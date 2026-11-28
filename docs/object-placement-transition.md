# Shared tabletop placement — v0.902

Pure screen-to-table coordinates, bounds, drag displacement and nearest-frame
selection are shared through TabulaObjectSnap. Live card dragging and card/pile
frame targeting use this geometry. Existing occupancy, stacking, Monte Carlo,
Celtic cross and mobile/desktop rules stay in their adapters.

TabulaObjectEngine now supports atomic named-object placement into a free
container and relocation of that container without changing object identity,
face, or the internal order of its contents. These operations are foundational:
live card arrays and the lot grid are not yet replaced by engine state.
No storage migration or new lot dragging UI in this step.

The existing card-engine unit test now loads its required pool-engine dependency.
Browser regression testing remains necessary.
