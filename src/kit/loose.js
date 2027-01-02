/** 물건마다 [무게 kg, 모양, 튀는 정도, 거칠기, 소리] */
export const KIND = { trashbag: [3.5, "blob", 0.05, 1.1, "bag"], cardboard_box_01: [1.1, "box", 0.1, 0.8, "card"], plastic_crate_01: [1.4, "box", 0.25, 0.5, "crate"], plastic_crate_02: [1.4, "box", 0.25, 0.5, "crate"], potted_plant_02: [6, "box", 0.05, 0.9, "pot"], can: [0.06, "can", 0.35, 0.35, "can"], cone: [1.6, "cone", 0.25, 0.8, "crate"], ball: [0.42, "ball", 0.72, 0.6, "ball"] };
export const LOOSE = k => !!KIND[k];
