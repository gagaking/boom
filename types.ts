

export interface StyleAndEffect {
  style: string;
  lighting: string;
  overallStyle: string;
  postProcessingColor: string;
}

export interface LightingAndCamera {
  mainLight: string;
  lightRatio: string;
  shadows: string;
  shotType: string;
  cameraAngle: string;
  focalLength: string;
  ambientLightReflections: string;
  localLightEffects: string;
  subjectAndBackgroundSimple: string;
}

export interface SubjectAndPose {
  person: string;
  facialExpression: string;
  gaze: string;
  microActions: string;
  subjectPosition: string;
  headPosition: string;
  torsoPose: string;
  leftArmPose: string;
  rightArmPose: string;
  leftLegPose: string;
  rightLegPose: string;
  toePosition: string;
}

export interface PrimaryColorsAndAtmosphere {
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  overallAtmosphere: string;
  localGradient: string;
  environmentalReflection: string;
}

export interface BackgroundAndSpace {
  geometry: string;
  scale: string;
  material: string;
  lightInteraction: string;
  spatialSense: string;
}

export interface PropsAndInteraction {
  propType: string;
  interaction: string;
  fingerJointAngles: string;
  fabricFolds: string;
  propRatio: string;
}

export interface ActionAndDetails {
  mainAction: string;
  leftHand: string;
  rightHand: string;
  accessories: string;
  gaze: string;
  microAction: string;
}

export interface OutfitAndStyle {
  top: string;
  bottom: string;
  footwear: string;
  reflectionAndFolds: string;
  colorHarmony: string;
  outfitConsistency: string;
}

export interface SpecialEffects {
  effects: string;
  postProcessing: string;
  materialAccuracy: string;
}

export interface StructuredPrompt {
  styleAndEffect: StyleAndEffect;
  lightingAndCamera: LightingAndCamera;
  subjectAndPose: SubjectAndPose;
  primaryColorsAndAtmosphere: PrimaryColorsAndAtmosphere;
  backgroundAndSpace: BackgroundAndSpace;
  propsAndInteraction: PropsAndInteraction;
  actionAndDetails: ActionAndDetails;
  outfitAndStyle: OutfitAndStyle;
  specialEffects: SpecialEffects;
  negativePrompt?: string; 
}


export interface ImagePromptPair {
  id: string;
  image?: File; // Optional for URL imports
  imageUrl: string;
  imageDataUrl?: string;
  prompt: string;
  litePrompt?: string;
  negativePrompt?: string;
  structuredPrompt?: StructuredPrompt;
  imageName?: string;
  styleName?: string;
  imageTags?: string;
  isUrlImport?: boolean; // Flag for CSV URL imports
}

export interface ReusedPromptPair {
    id: string;
    masterPrompt: string;
    childPrompt: string;
}

export interface LibraryPrompt {
  id: string;
  prompt: string;
  createdAt: number;
  name: string;
  imageDataUrl?: string;
  isNegative?: boolean;
}

export interface CustomPreset {
    id: string;
    label: string;
    value: string;
    pinned?: boolean;
}