# Shared object viewer — v0.898

Cards and lots now use the same DOM screen renderer for single and comparison
views, the same previous/next controls, keyboard navigation and generic face
presentation effects. Render adapters supply the title, context, body, footer
and face. The host still manages modal lifecycle, focus and its existing sizing:
cards use the tabletop modal and lots use the native instrument dialog (which
also supports the vessel-only operating view). Do not create new instrument-
specific result viewers; extend the shared renderer or host contract instead.

The renderer does not draw, reveal, collect or mutate physical objects. Card
inspection retains its face-up-only policy and card-specific artwork/text;
lot inspection retains its explicit reveal-on-selection policy. The fortune
adapter maps existing favorable/unfavorable values to optional generic warm/cool
effects. Card artwork uses the generic entrance animation; no fortune judgment
is assigned to tarot cards. Reduced-motion preferences disable the animations.

Comparison return remains available through card navigation; native lot
navigation additionally supports arrow keys. Existing selection order is
preserved. This step does not unify the two modal host lifecycles, tabletop
placement, reading storage, or dice physics. Browser verification is required.
