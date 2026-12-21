# e-footprint interface

People use the interface to describe a digital service, estimate its environmental impact and compare alternatives.

## Language

**Modeling**: A user's description of a digital service in e-footprint, including the objects, relationships and assumptions used to estimate its impact.

_Avoid_: Model for this artifact. An AI model and the calculation model are different concepts.

**Object library**: A collection of reusable servers and edge devices. Each **modeling** can have its own object library.

**Library entry**: A named server or edge device in an **object library**, including its storage or components. Adding it to a **modeling** creates an independent copy.

**Single-modeling file**: A file containing one **modeling** and its **object library**, if it has one.

**Comparison file**: A file containing two **modelings**, each with its own settings and optional **object library**, and a record of which modeling was active.

**Object library file**: A file containing an **object library** on its own. Loading it replaces the library of the active **modeling** and leaves previously added copies unchanged.
