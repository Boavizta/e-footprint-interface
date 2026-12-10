const {
    initBootstrapWidgets, disposeShownWidgets, hardenAgainstDisposedTipEvents,
} = require("../theme/static/scripts/bootstrap_widgets.js");

let popoverCalls;
let tooltipCalls;
let disposeCalls;

beforeEach(() => {
    document.body.innerHTML = "";
    popoverCalls = [];
    tooltipCalls = [];
    disposeCalls = [];
    global.bootstrap = {
        Popover: {
            getOrCreateInstance: el => {
                popoverCalls.push(el);
                return { _id: el.id };
            },
            getInstance: el => ({ dispose: () => disposeCalls.push(`popover:${el.id}`) }),
        },
        Tooltip: {
            getOrCreateInstance: (el, config) => {
                tooltipCalls.push({ el, config });
                return { _id: el.id };
            },
            getInstance: el => ({ dispose: () => disposeCalls.push(`tooltip:${el.id}`) }),
        },
    };
});

afterEach(() => {
    delete global.bootstrap;
});

test("initBootstrapWidgets initializes popovers in the given root", () => {
    document.body.innerHTML = `
        <div id="a" data-bs-toggle="popover"></div>
        <div id="b" data-bs-toggle="popover"></div>
    `;
    initBootstrapWidgets(document);
    expect(popoverCalls.map(el => el.id).sort()).toEqual(["a", "b"]);
});

test("initBootstrapWidgets initializes generic tooltips but skips .truncated-text-tooltip", () => {
    document.body.innerHTML = `
        <button id="disabled-btn" data-bs-toggle="tooltip"></button>
        <span id="truncated" class="truncated-text-tooltip" data-bs-toggle="tooltip"></span>
    `;
    initBootstrapWidgets(document);
    expect(tooltipCalls.map(c => c.el.id)).toEqual(["disabled-btn"]);
});

test("initBootstrapWidgets scopes to the provided root", () => {
    document.body.innerHTML = `
        <div id="outside" data-bs-toggle="popover"></div>
        <div id="scope">
            <div id="inside" data-bs-toggle="popover"></div>
        </div>
    `;
    initBootstrapWidgets(document.getElementById("scope"));
    expect(popoverCalls.map(el => el.id)).toEqual(["inside"]);
});

test("initBootstrapWidgets initializes the scope element itself when it matches", () => {
    // After an htmx OOB outerHTML swap, htmx fires htmx:afterSettle with elt = the
    // newly-swapped-in root element. If the tooltip attributes live on that root (as
    // they do on #btn-open-panel-result and #show-results-toolbar-btn), descendants-only
    // queries would miss it and the tooltip would never get a Bootstrap instance until
    // the next full page reload.
    document.body.innerHTML = `<div id="root" data-bs-toggle="tooltip" title="x"></div>`;
    initBootstrapWidgets(document.getElementById("root"));
    expect(tooltipCalls.map(c => c.el.id)).toEqual(["root"]);
});

test("initBootstrapWidgets no-ops when bootstrap is undefined", () => {
    delete global.bootstrap;
    document.body.innerHTML = `<div data-bs-toggle="popover"></div>`;
    expect(() => initBootstrapWidgets(document)).not.toThrow();
});

test("disposeShownWidgets disposes shown tooltips/popovers in the swap target", () => {
    // A swap that removes a trigger while its tip is shown would otherwise orphan the
    // tip (Bootstrap appends it to <body>, outside the swap target). The shown trigger
    // is identified by aria-describedby pointing at a tooltip-/popover- tip.
    document.body.innerHTML = `
        <div id="target">
            <button id="shown-tip" aria-describedby="tooltip1234"></button>
            <button id="shown-pop" aria-describedby="popover5678"></button>
            <button id="not-shown"></button>
        </div>`;
    disposeShownWidgets(document.getElementById("target"));
    expect(disposeCalls.sort()).toEqual(["popover:shown-pop", "tooltip:shown-tip"]);
});

test("disposeShownWidgets leaves shown widgets outside the swap target untouched", () => {
    document.body.innerHTML = `
        <button id="outside" aria-describedby="tooltip9999"></button>
        <div id="target"></div>`;
    disposeShownWidgets(document.getElementById("target"));
    expect(disposeCalls).toEqual([]);
});

test("disposeShownWidgets disposes the scope element itself when it matches", () => {
    // OOB outerHTML swaps fire with the swapped element as the root; if it carries the
    // shown tip, a descendants-only query would miss it.
    document.body.innerHTML = `<button id="root" aria-describedby="tooltip4321"></button>`;
    disposeShownWidgets(document.getElementById("root"));
    expect(disposeCalls).toEqual(["tooltip:root"]);
});

test("object-library-picking#library-download: an out-of-band swap disposes the tooltip shown on the element it replaces", () => {
    // htmx fires htmx:oobBeforeSwap on the element an out-of-band swap is about to replace.
    document.body.innerHTML = `
        <li id="download-menu"><a id="download-model" aria-describedby="tooltip42"></a></li>
        <button id="outside" aria-describedby="tooltip7"></button>`;
    const replaced = document.getElementById("download-menu");
    replaced.dispatchEvent(new CustomEvent("htmx:oobBeforeSwap", { bubbles: true, detail: { target: replaced } }));
    expect(disposeCalls).toEqual(["tooltip:download-model"]);
});

test("disposeShownWidgets ignores aria-describedby unrelated to bootstrap tips", () => {
    document.body.innerHTML = `
        <div id="target"><input id="field" aria-describedby="help-text"></div>`;
    disposeShownWidgets(document.getElementById("target"));
    expect(disposeCalls).toEqual([]);
});

test("disposeShownWidgets no-ops when bootstrap is undefined", () => {
    delete global.bootstrap;
    document.body.innerHTML = `<button aria-describedby="tooltip1"></button>`;
    expect(() => disposeShownWidgets(document)).not.toThrow();
});

test("initBootstrapWidgets creates non-animated tooltips (synchronous hide)", () => {
    // animation: false keeps hide() synchronous, so its cleanup can't be deferred past a swap
    // that disposes the instance (which would then throw on a nulled _element).
    document.body.innerHTML = `<button id="t" data-bs-toggle="tooltip" title="x"></button>`;
    initBootstrapWidgets(document);
    expect(tooltipCalls[0].config).toMatchObject({ animation: false });
});

describe("hardenAgainstDisposedTipEvents", () => {
    // Simulate the two Bootstrap methods that throw when a disposed instance (Bootstrap nulls every
    // own property on dispose) is re-entered by a trailing hover/focus event after an HTMX swap.
    function makeProto() {
        const calls = [];
        const proto = {
            _isWithActiveTrigger() { return Object.values(this._activeTrigger).includes(true); },
            hide() { this._element.removeAttribute("aria-describedby"); calls.push("hide"); },
            _leave() { calls.push("leave"); },
            _enter() { calls.push("enter"); },
            show() { calls.push("show"); },
            toggle() { calls.push("toggle"); },
        };
        return { proto, calls };
    }

    test("a disposed instance no-ops instead of throwing; a live one runs the original", () => {
        const { proto, calls } = makeProto();
        global.bootstrap = { Tooltip: { prototype: proto } };
        hardenAgainstDisposedTipEvents();

        const live = Object.assign(Object.create(proto), {
            _element: { removeAttribute: () => {} }, _activeTrigger: { hover: true } });
        expect(live._isWithActiveTrigger()).toBe(true);
        expect(() => live.hide()).not.toThrow();
        expect(calls).toContain("hide");

        const dead = Object.assign(Object.create(proto), { _element: null, _activeTrigger: null });
        expect(dead._isWithActiveTrigger()).toBe(false);   // boolean, not a throw
        ["hide", "_leave", "_enter", "show", "toggle"].forEach(m => expect(() => dead[m]()).not.toThrow());
    });

    test("pins _isAnimated() to false so hide()'s cleanup can't defer past a dispose", () => {
        // Bootstrap defers hide()'s `this._element.removeAttribute(...)` behind the fade via
        // _queueCallback(…, this._isAnimated()); an HTMX swap disposing the instance mid-fade then fires
        // that closure on a nulled _element. Pinning _isAnimated false makes the cleanup run inline.
        const { proto } = makeProto();
        proto._isAnimated = () => true;  // an animated tip (config animation or a `fade`-classed template)
        global.bootstrap = { Tooltip: { prototype: proto } };
        hardenAgainstDisposedTipEvents();
        expect(Object.create(proto)._isAnimated()).toBe(false);
    });

    test("installs once (idempotent, no double-wrap)", () => {
        const { proto } = makeProto();
        global.bootstrap = { Tooltip: { prototype: proto } };
        hardenAgainstDisposedTipEvents();
        const wrapped = proto.hide;
        hardenAgainstDisposedTipEvents();
        expect(proto.hide).toBe(wrapped);
    });

    test("no-ops when bootstrap is undefined", () => {
        delete global.bootstrap;
        expect(() => hardenAgainstDisposedTipEvents()).not.toThrow();
    });
});
