# Wall picture crops

The five small jpgs here are the faces of the pictures on the painted walls, cut out of the
painting itself and straightened, for `src/pictures.js`:

| File | What it is | Size (px) |
| --- | --- | --- |
| `landscape.jpg` | the framed landscape with a tree above the bed's head | 256 x 184 |
| `portrait-boch.jpg` | the portrait of Eugene Boch, high on the right wall | 180 x 240 |
| `portrait-milliet.jpg` | the portrait of Paul-Eugene Milliet, right of it | 180 x 210 |
| `print-left.jpg` | the narrow light print below the portraits | 120 x 220 |
| `print-right.jpg` | the wide light print below the portraits | 240 x 196 |

- Source image: Vincent van Gogh, *The Bedroom*,
  Arles, October 1888, oil on canvas, 72.4 x 91.3 cm, Van Gogh Museum, Amsterdam (Vincent van
  Gogh Foundation), object number s0047V1962; the 1800 px wide copy of the museum's scan
  (https://iiif.micr.io/ZKSPH/full/max/0/default.jpg).
- How they were made: each picture's four painted corners were marked on the 1800 px copy
  and the quad was mapped to a rectangle with a perspective transform (PIL, bicubic), saved
  as jpg at quality 86. The painting's top edge cuts the Milliet portrait, so its top 40 rows
  are filled from its first row and closed with its frame's bottom strip turned over.
- Credit: Van Gogh Museum, Amsterdam (Vincent van Gogh Foundation).
- Terms: The museum's collection images "can be downloaded for
  free for non-commercial use"
  (https://www.vangoghmuseum.nl/en/about/organisation/terms-and-conditions/use-and-permissions-of-collection-images).
  The painting itself is in the public domain; Wikimedia Commons marks the scan as "a faithful
  photographic reproduction of a two-dimensional, public domain work of art"
  (https://commons.wikimedia.org/wiki/File:De_slaapkamer_-_s0047V1962_-_Van_Gogh_Museum.jpg).

These crops are the only part of the painting the page loads; everything else is painted in
code.
