"""The calls of ``model_builder.narrate`` for a template. ``{% load narrate %}``, then, one tag a line:

    {% narrate "sentence" key=value … %}
    {% event "sentence" key=value … %}
    {% section "headline" %}
    {% planned "<feature>#<slug>:<place>" "clause" key=value … expect key=value … distinct key … today "…" %}
    {% evidence "<feature>#<slug>" "what is seen here today" key=value … expect key=value … distinct key … %}
    {% built "<feature>#<slug>:<place>" %}

A tag renders nothing. ``built`` stands where a ``planned`` tag stood once its place is code, and says its place
alone. Its pairs are its watch, and those after ``expect`` what the place should see, a key of
the watch each: both are resolved only when a test run collects, in the context the tag is rendered in. The
words after ``distinct`` are the keys of the watch each crossing should see a value of its own for, and the literal
after ``today`` what a planned place does now. The source index reads the tags as sites of the template, and what
is distinct and what is said of today from them alone
(``comprehension_harness/python/source_index.py``).
"""
from django import template

from model_builder import narrate as calls

register = template.Library()
TAGGED = ("planned", "evidence")
PARTS = ("expect", "distinct", "today")


def _said(word: str, call: str) -> str:
    if len(word) < 2 or word[0] != '"' or word[-1] != '"':
        raise template.TemplateSyntaxError(f"{{% {call} %}} opens with literal strings in double quotes, not {word}")
    return word[1:-1].replace('\\"', '"')


class Call(template.Node):
    def __init__(self, call, tag, sentence, watch, expect, file, line):
        self.call, self.tag, self.sentence, self.watch, self.expect = call, tag, sentence, watch, expect
        self.file, self.line = file, line

    def render(self, context):
        def reader(pairs):
            return (lambda: {key: value.resolve(context) for key, value in pairs.items()}) if pairs else None

        calls.template_call(self.call, self.file, self.line, self.sentence, reader(self.watch), self.tag,
                            reader(self.expect))
        return ""


def _compile(parser, token):
    call, *words = token.split_contents()
    if call == "built":
        if len(words) != 1:
            raise template.TemplateSyntaxError('{% built %} takes one literal, "<feature>#<slug>:<place>"')
        return Call(call, _said(words[0], call), "", {}, {}, parser.origin.name, token.lineno)
    if call == "section" and len(words) != 1:
        raise template.TemplateSyntaxError("{% section %} takes one literal, its headline")
    literals = 2 if call in TAGGED else 1
    if len(words) < literals:
        raise template.TemplateSyntaxError(f"{{% {call} %}} takes {'its tag and ' if literals == 2 else ''}its sentence")
    quoted = [_said(word, call) for word in words[:literals]]
    said = {"watch": [], "expect": [], "distinct": [], "today": []}
    part = "watch"
    for word in words[literals:]:
        if word in PARTS:
            part = word
        else:
            said[part].append(word)

    def compiled(some) -> dict:
        read = {}
        for pair in some:
            key, separator, expression = pair.partition("=")
            if not separator or not key.isidentifier() or not expression:
                raise template.TemplateSyntaxError(f"{{% {call} %}} gives its watch as key=value pairs, not {pair}")
            read[key] = parser.compile_filter(expression)
        return read

    watch = compiled(said["watch"])
    if not set(said["distinct"]) <= set(watch):
        raise template.TemplateSyntaxError(f"{{% {call} %}} names after distinct keys of its watch, not "
                                           f"{' '.join(said['distinct'])}")
    if said["today"] and (call != "planned" or len(said["today"]) != 1):
        raise template.TemplateSyntaxError(f"{{% {call} %}} says one literal after today, and a planned tag alone does")
    for word in said["today"]:
        _said(word, call)
    return Call(call, quoted[0] if literals == 2 else None, quoted[-1], watch, compiled(said["expect"]),
                parser.origin.name, token.lineno)


for name in ("narrate", "event", "section", *TAGGED, "built"):
    register.tag(name, _compile)
