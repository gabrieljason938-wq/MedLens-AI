export interface ZAnatomyManifestLayer {
  id: string;
  label: string;
  fileName: string;
  url: string;
  sourceFbx?: string;
  defaultVisible: boolean;
  defaultOpacity?: number;
  meshCount: number;
  sizeBytes?: number;
  bounds?: {
    min: [number, number, number];
    max: [number, number, number];
  };
  sampleOrgans?: string[];
}

export interface ZAnatomyManifest {
  source: string;
  license: string;
  derivedFrom: string;
  generatedAt?: string;
  globalBounds: {
    min: [number, number, number];
    max: [number, number, number];
  };
  layers: ZAnatomyManifestLayer[];
}

export interface ZAnatomyAttribution {
  title: string;
  authors: string;
  license: string;
  licenseUrl: string;
  sourceUrl: string;
  repoUrl?: string;
}

export const Z_ANATOMY_ATTRIBUTIONS: ZAnatomyAttribution[] = [
  {
    title: 'Z-Anatomy — Open-Source 3D Human Anatomy Atlas',
    authors: 'Gauthier Kervyn & Z-Anatomy Contributors',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    sourceUrl: 'https://www.z-anatomy.com/',
    repoUrl: 'https://github.com/LluisV/Z-Anatomy',
  },
  {
    title: 'BodyParts3D / Anatomical Polygon Database',
    authors: 'Database Center for Life Science (DBCLS), University of Tokyo',
    license: 'CC BY-SA 2.1 Japan',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/2.1/jp/deed.en',
    sourceUrl: 'https://lifesciencedb.jp/bp3d/',
  },
];

export const Z_ANATOMY_REFERENCE_CREDITS: string[] = [
  'Z-Anatomy (CC BY-SA 4.0)',
  'BodyParts3D by DBCLS (CC BY-SA 2.1 Japan)',
  'Terminologia Anatomica (TA98 / TA2) nomenclature',
];
