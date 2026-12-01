# Check device unit counts after creating an edge group

An exploratory library run found that creating an `EdgeDeviceGroup` around an already computed
device left its `total_nb_of_units` stale until a later edit. The bootstrap assembles its graph
before computation. Whether the ordinary interface group editor reaches the stale state is open.

Reproduce by computing the device, creating a group around it with more than one device per
group, and checking the resulting unit count and server-call volume without another edit.
If the interface path reproduces it, trace which mutation should invalidate the library value.

Original observation in `git show 654067f9:specs/features/ai-bootstrap-edge/gates.md`.
