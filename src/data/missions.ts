import { FieldMissionDef } from '../types/game';

export const MISSIONS: FieldMissionDef[] = [
  {
    id: 'mission_f2_breaker',
    type: 'breaker',
    triggerMinute: 120, // 01:30
    floorLabel: 'ชั้น 2 ตึก 6',
    affectedCameras: ['CAM-01', 'CAM-02', 'CAM-03'],
    objectiveToTarget: 'ไปซ่อมตู้ไฟ ชั้น 2 ตึก 6',
    objectiveReturn: 'กลับไปที่ป้อมยาม',
    nodes: [
      {
        id: 'f2_node_0',
        labelTh: 'หน้าประตูป้อมยาม ชั้น 1',
        imagePath: '/assets/field/guard_booth_door.jpg?v=2',
        preset: 'booth_exit',
      },
      {
        id: 'f2_node_1',
        labelTh: 'บันไดขึ้นชั้น 2 อาคาร 6',
        imagePath: '/assets/field/stairs_f2_f3.jpg',
        preset: 'stairs',
        scare: {
          kind: 'heartbeat',
          sanityDamage: 0,
          captionTh: 'เสียงฝีเท้าหนัก ๆ ดังสะท้อนอยู่ชั้นบน...',
        },
      },
      {
        id: 'f2_node_2',
        labelTh: 'โถงหน้าบันได ชั้น 2',
        imagePath: '/assets/field/hall_f3_dark.jpg',
        preset: 'corridor_dark',
        scare: {
          kind: 'ghost_flash',
          sanityDamage: 20,
          imagePath: '/assets/field/ghost_silhouette.jpg',
          captionTh: 'มีเงาดำตะคุ่ม ๆ ยืนนิ่งอยู่กลางโถง... ก่อนหายวับไป!',
          chance: 0.4,
          quietCaptionTh: 'เสียงก๊อกแก๊กดังเบา ๆ มาจากมุมมืดตรงทางเดิน...',
        },
        peekScare: {
          imagePath: '/assets/field/ghost_peek_edge.jpg',
          triggerZone: { xMin: 22, xMax: 48, yMin: 25, yMax: 75 },
          durationMs: 720,
          captionTh: 'มีหัวผีโผล่แอบมองจากขอบเสา... แล้วแวบหายไป!',
          chance: 0.35,
        },
      },
      {
        id: 'f2_node_3',
        labelTh: 'ตู้เบรกเกอร์หลัก ชั้น 2',
        imagePath: '/assets/field/breaker_f2_box.jpg?v=2',
        preset: 'breaker_wall',
      },
    ],
  },
  {
    id: 'mission_f3_camera',
    type: 'camera',
    triggerMinute: 210, // 03:00
    floorLabel: 'ทางเดิน ชั้น 3 ตึก 6',
    affectedCameras: ['CAM-05'],
    objectiveToTarget: 'ไปซ่อมกล้อง ทางเดิน ชั้น 3 ตึก 6',
    objectiveReturn: 'กลับไปที่ป้อมยาม',
    nodes: [
      {
        id: 'f3_node_0',
        labelTh: 'หน้าประตูป้อมยาม ชั้น 1',
        imagePath: '/assets/field/guard_booth_door.jpg?v=2',
        preset: 'booth_exit',
      },
      {
        id: 'f3_node_1',
        labelTh: 'บันไดขึ้นชั้น 3 อาคาร 6',
        imagePath: '/assets/field/stairs_f2_f3.jpg',
        preset: 'stairs',
        scare: {
          kind: 'heartbeat',
          sanityDamage: 0,
          captionTh: 'ลมเย็นยะเยือกพัดสวนลงมาจากชั้น 3...',
        },
      },
      {
        id: 'f3_node_2',
        labelTh: 'ทางเดินมืด ชั้น 3',
        imagePath: '/assets/field/hall_f3_dark.jpg',
        preset: 'corridor_dark',
        scare: {
          kind: 'jumpscare',
          sanityDamage: 35,
          imagePath: '/assets/field/field_jumpscare.jpg',
          captionTh: 'เสียงกระซิบดังข้างหู! มีบางอย่างโผล่พุ่งเข้าใส่แสงไฟฉาย!',
          chance: 0.25,
          quietCaptionTh: 'เหมือนมีเสียงกระซิบแผ่ว ๆ พัดผ่านข้างหูในความมืด...',
        },
        peekScare: {
          imagePath: '/assets/field/ghost_peek_edge.jpg',
          triggerZone: { xMin: 22, xMax: 48, yMin: 25, yMax: 75 },
          durationMs: 720,
          captionTh: 'มีหัวผีโผล่แอบมองจากขอบเสา... แล้วแวบหายไป!',
          chance: 0.3,
        },
      },
      {
        id: 'f3_node_3',
        labelTh: 'จุดติดตั้งกล้อง CAM-05 ชั้น 3',
        imagePath: '/assets/field/cam05_mount_broken.jpg?v=2',
        preset: 'camera_mount',
      },
    ],
  },
  {
    id: 'mission_f3_stairs_camera',
    type: 'camera',
    triggerMinute: 300, // 04:30
    floorLabel: 'โถงบันได ชั้น 3 ตึก 6',
    affectedCameras: ['CAM-06'],
    objectiveToTarget: 'ไปซ่อมกล้อง โถงบันได ชั้น 3 ตึก 6',
    objectiveReturn: 'กลับไปที่ป้อมยาม',
    nodes: [
      {
        id: 'f5_node_0',
        labelTh: 'หน้าประตูป้อมยาม ชั้น 1',
        imagePath: '/assets/field/guard_booth_door.jpg?v=2',
        preset: 'booth_exit',
      },
      {
        id: 'f5_node_1',
        labelTh: 'บันไดขึ้นชั้น 3 อาคาร 6',
        imagePath: '/assets/field/stairs_f2_f3.jpg',
        preset: 'stairs',
        scare: {
          kind: 'heartbeat',
          sanityDamage: 0,
          captionTh: 'เสียงหัวใจเต้นดังจนแทบกลบเสียงฝีเท้าตัวเอง...',
        },
      },
      {
        id: 'f5_node_2',
        labelTh: 'โถงหน้าบันได ชั้น 3',
        imagePath: '/assets/field/hall_f3_dark.jpg',
        preset: 'corridor_dark',
        scare: {
          kind: 'ghost_flash',
          sanityDamage: 25,
          imagePath: '/assets/field/ghost_silhouette.jpg',
          captionTh: 'เงาสีดำยืนจ้องอยู่กลางโถงบันได!',
          chance: 0.4,
          quietCaptionTh: 'เสียงเคาะเบา ๆ ดังสะท้อนมาจากชั้นบน...',
        },
        peekScare: {
          imagePath: '/assets/field/ghost_peek_edge.jpg',
          triggerZone: { xMin: 22, xMax: 48, yMin: 25, yMax: 75 },
          durationMs: 720,
          captionTh: 'มีหัวผีโผล่แอบมองจากขอบเสา... แล้วแวบหายไป!',
          chance: 0.35,
        },
      },
      {
        id: 'f5_node_3',
        labelTh: 'จุดติดตั้งกล้อง CAM-06 โถงบันได ชั้น 3',
        imagePath: '/assets/field/cam06_mount_broken.jpg?v=2',
        preset: 'camera_mount',
      },
    ],
  },
  {
    id: 'mission_cam01_repair',
    type: 'camera',
    triggerMinute: 9999, // Event-only: triggered by reporting cam01_stand
    floorLabel: 'ทางเดิน ชั้น 2 ตึก 6',
    affectedCameras: ['CAM-01'],
    objectiveToTarget: 'ไปซ่อมกล้อง CAM-01 ทางเดิน ชั้น 2 ตึก 6',
    objectiveReturn: 'กลับไปที่ป้อมยาม',
    nodes: [
      {
        id: 'c1_node_0',
        labelTh: 'หน้าประตูป้อมยาม ชั้น 1',
        imagePath: '/assets/field/guard_booth_door.jpg?v=2',
        preset: 'booth_exit',
      },
      {
        id: 'c1_node_1',
        labelTh: 'บันไดขึ้นชั้น 2 อาคาร 6',
        imagePath: '/assets/field/stairs_f2_f3.jpg',
        preset: 'stairs',
      },
      {
        id: 'c1_node_2',
        labelTh: 'ทางเดินมืดหน้าห้องเรียน ชั้น 2',
        imagePath: '/assets/field/hall_f2_dark.jpg?v=2',
        preset: 'corridor_dark',
      },
      {
        id: 'c1_node_3',
        labelTh: 'จุดติดตั้งกล้อง CAM-01 ทางเดิน ชั้น 2',
        imagePath: '/assets/field/cam05_mount_broken.jpg?v=2',
        preset: 'camera_mount',
      },
    ],
  },
  {
    id: 'mission_power_outage',
    type: 'breaker',
    triggerMinute: 9999, // Event-only: triggered when CAM-06 generator hits 0%
    floorLabel: 'ตู้ไฟหลัก ชั้น 2 ตึก 6',
    affectedCameras: ['CAM-01', 'CAM-02', 'CAM-03', 'CAM-04', 'CAM-05', 'CAM-06'],
    objectiveToTarget: 'ไฟหมด! ไปซ่อมตู้ไฟหลักก่อน (1/2)',
    objectiveReturn: 'ซ่อมตู้ไฟแล้ว — กลับไปซ่อมกล้องต่อ',
    nodes: [
      {
        id: 'po_node_0',
        labelTh: 'หน้าประตูป้อมยาม ชั้น 1',
        imagePath: '/assets/field/guard_booth_door.jpg?v=2',
        preset: 'booth_exit',
      },
      {
        id: 'po_node_1',
        labelTh: 'บันไดขึ้นชั้น 2 อาคาร 6',
        imagePath: '/assets/field/stairs_f2_f3.jpg',
        preset: 'stairs',
      },
      {
        id: 'po_node_2',
        labelTh: 'ตู้เบรกเกอร์หลัก ชั้น 2',
        imagePath: '/assets/field/breaker_f2_box.jpg?v=2',
        preset: 'breaker_wall',
      },
    ],
  },
  {
    id: 'mission_power_cam_repair',
    type: 'camera',
    triggerMinute: 9999, // Event-only: follows mission_power_outage
    floorLabel: 'กล่องสัญญาณกล้องหลัก ชั้น 3 ตึก 6',
    affectedCameras: ['CAM-01', 'CAM-02', 'CAM-03', 'CAM-04', 'CAM-05', 'CAM-06'],
    objectiveToTarget: 'ไปซ่อมกล่องสัญญาณกล้องหลัก (2/2)',
    objectiveReturn: 'กลับไปที่ป้อมยาม',
    nodes: [
      {
        id: 'pc_node_0',
        labelTh: 'หน้าประตูป้อมยาม ชั้น 1',
        imagePath: '/assets/field/guard_booth_door.jpg?v=2',
        preset: 'booth_exit',
      },
      {
        id: 'pc_node_1',
        labelTh: 'บันไดขึ้นชั้น 3 อาคาร 6',
        imagePath: '/assets/field/stairs_f2_f3.jpg',
        preset: 'stairs',
      },
      {
        id: 'pc_node_2',
        labelTh: 'จุดติดตั้งกล่องสัญญาณกล้องหลัก ชั้น 3',
        imagePath: '/assets/field/cam06_mount_broken.jpg?v=2',
        preset: 'camera_mount',
      },
    ],
  },
];

export function getMissionById(id: string | null): FieldMissionDef | undefined {
  if (!id) return undefined;
  return MISSIONS.find((m) => m.id === id);
}
