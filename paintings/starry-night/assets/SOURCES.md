# Layer images

`sky.webp`, `far.webp`, `hills.webp`, `village.webp`, `cypress.webp` and `bushes.webp` are cut
from Vincent van Gogh, *The Starry Night*, 1889, The Museum of Modern Art, New York; scan Google
Art Project via Wikimedia Commons, public domain
(https://commons.wikimedia.org/wiki/File:Van_Gogh_-_Starry_Night_-_Google_Art_Project.jpg;
PD-Art, PD-old-100-expired).

Made by a script in the private source from the scan decoded at an eighth of its size (5571 x 4412), with
the bare canvas at the edges cropped off and the result scaled to 3200 px wide. Each image holds
one depth layer: the painting's own paint where that layer shows, plus, where a nearer layer
hides it, strokes painted by the tool in the colours and directions of the paint round them (so
the head sway reveals paint, not a gap). `layers.json` gives each image's place in the painting
(`rect`, in px of the 3200 px painting), the crop, the horizon and the ridge lines.
