# MedLens public artwork

`hero-anatomy.webp`, `hero-anatomy-640.webp`, `auth-heart.webp`, and `auth-heart-700.webp` are static renders derived from the genuine Z-Anatomy GLB files already supplied with MedLens AI. They are not stock photographs or AI-generated anatomy.

Source meshes: `/models/z-anatomy/body.glb`, `/models/z-anatomy/visceral.glb`, and `/models/z-anatomy/cardiovascular.glb`. The isolated heart uses the actual ventricular/atrial meshes, coronary vessels, pulmonary roots, aortic structures, and caval structures. No substitute organ geometry was constructed. Tissue colours, lights and camera composition were art-directed for a static product presentation.

Z-Anatomy — Gauthier Kervyn & Z-Anatomy contributors — [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Source: [Z-Anatomy](https://www.z-anatomy.com/), [Z-Anatomy repository](https://github.com/LluisV/Z-Anatomy).

Underlying BodyParts3D data: Database Center for Life Science (DBCLS), University of Tokyo — [CC BY-SA 2.1 Japan](https://creativecommons.org/licenses/by-sa/2.1/jp/deed.en), [source](https://lifesciencedb.jp/bp3d/).

These derivative artwork files are distributed under CC BY-SA 4.0. Existing anatomical attribution in the product footer remains present.

Reproduction: start the existing development server, open `/artwork-studio.html`, render the human and heart studies, save their PNG exports under `artifacts/cinematic-artwork/` as `human-source.png` and `heart-source.png`, and run `scripts/optimize-public-artwork.py`. The studio is a development-only authoring entry, not loaded by the application or copied as a production entry point.
