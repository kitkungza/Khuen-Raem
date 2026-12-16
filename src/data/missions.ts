import { FieldMissionDef } from '../types/game';

export const MISSIONS: FieldMissionDef[] = [
  {
    id: 'mission_f2_breaker',
    type: 'breaker',
    triggerMinute: 120, // 01:30
    floorLabel: 'ชั้น 2 ตึก 6',
    affectedCameras: ['CAM-02', 'CAM-03', 'CAM-04'],
    objectiveToTarget: 'ไปซ่อมตู้ไฟ ชั้น 2 ตึก 6',
    objectiveReturn: 'กลับไปที่ป้อมยาม',
    nodes: [
      {
        id: 'f2_node_0',
        labelTh: 'หน้าประตูป้อมยาม ชั้น 1',
        imagePath: '/assets/field/guard_booth_door.jpg',
        preset: 'booth_exit',
      },
      {
        id: 'f2_node_1',
        labelTh: 'บันไดขึ้นชั้น 2 อาคาร 6',
        imagePath: '/assets/field/stairs_f1_f2.jpg',
        preset: 'stairs',
        scare: {
          kind: 'heartbeat',
          sanityDamage: 0,
          captionTh: 'เสียงฝีเท้าหนัก ๆ ดังสะท้อนอยู่ชั้นบน...',
        },
      },
      {
        id: 'f2_node_2',
        labelTh: 'ทางเดินมืดหน้าห้องเรียน ชั้น 2',
        imagePath: '/assets/field/hall_f2_dark.jpg',
        preset: 'corridor_dark',
        scare: {
          kind: 'ghost_flash',
          sanityDamage: 20,
          captionTh: 'มีเงาคนยืนนิ่งอยู่ปลายทางเดิน ก่อนหายวับไป!',
        },
      },
      {
        id: 'f2_node_3',
        labelTh: 'ตู้เบรกเกอร์หลัก ชั้น 2',
        imagePath: '/assets/field/breaker_f2_box.jpg',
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
        imagePath: '/assets/field/guard_booth_door.jpg',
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
          captionTh: 'เสียงกระซิบดังข้างหู! มีบางอย่างโผล่พุ่งผ่านแสงไฟฉาย!',
        },
      },
      {
        id: 'f3_node_3',
        labelTh: 'จุดติดตั้งกล้อง CAM-05 ชั้น 3',
        imagePath: '/assets/field/cam05_mount_broken.jpg',
        preset: 'camera_mount',
      },
    ],
  },
  {
    id: 'mission_f5_camera',
    type: 'camera',
    triggerMinute: 300, // 04:30
    floorLabel: 'ห้องประชุมใหญ่ ชั้น 5 ตึก 6',
    affectedCameras: ['CAM-07'],
    objectiveToTarget: 'ไปซ่อมกล้อง ห้องประชุมใหญ่ ชั้น 5 ตึก 6',
    objectiveReturn: 'กลับไปที่ป้อมยาม',
    nodes: [
      {
        id: 'f5_node_0',
        labelTh: 'หน้าประตูป้อมยาม ชั้น 1',
        imagePath: '/assets/field/guard_booth_door.jpg',
        preset: 'booth_exit',
      },
      {
        id: 'f5_node_1',
        labelTh: 'บันไดขึ้นชั้น 4–5 อาคาร 6',
        imagePath: '/assets/field/stairs_f3_f5.jpg',
        preset: 'stairs',
        scare: {
          kind: 'heartbeat',
          sanityDamage: 0,
          captionTh: 'เสียงหัวใจเต้นดังจนแทบกลบเสียงฝีเท้าตัวเอง...',
        },
      },
      {
        id: 'f5_node_2',
        labelTh: 'หน้าประตูห้องประชุมใหญ่ ชั้น 5',
        imagePath: '/assets/field/hall_f5_entrance.jpg',
        preset: 'auditorium_door',
        scare: {
          kind: 'ghost_flash',
          sanityDamage: 25,
          captionTh: 'เงาสีดำแนบอยู่หลังกระจกประตูห้องประชุม!',
        },
      },
      {
        id: 'f5_node_3',
        labelTh: 'ภายในห้องประชุมใหญ่ ชั้น 5',
        imagePath: '/assets/field/auditorium_f5_dark.jpg',
        preset: 'auditorium_inside',
        scare: {
          kind: 'jumpscare',
          sanityDamage: 40,
          captionTh: 'เสียงเก้าอี้ล้มดังสนั่นกลางความมืด!',
        },
      },
      {
        id: 'f5_node_4',
        labelTh: 'จุดติดตั้งกล้อง CAM-07 ห้องประชุมใหญ่',
        imagePath: '/assets/field/cam07_mount_broken.jpg',
        preset: 'camera_mount',
      },
    ],
  },
];

export function getMissionById(id: string | null): FieldMissionDef | undefined {
  if (!id) return undefined;
  return MISSIONS.find((m) => m.id === id);
}
