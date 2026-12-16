import { AnomalyDef } from '../types/game';

export const ANOMALIES: AnomalyDef[] = [
  // CAM-01: ลานใต้อาคาร ชั้น 1
  {
    id: 'cam01_anom01',
    cameraId: 'CAM-01',
    level: 1,
    titleTh: 'เก้าอี้ม้าหินหันเข้าหากล้องผิดปกติ',
    imagePath: '/assets/cameras/cam01_anom01.jpg',
    hitbox: { x: 24, y: 54, w: 18, h: 22 },
    placeholderKind: 'extra_chair_turned',
  },
  {
    id: 'cam01_anom02',
    cameraId: 'CAM-01',
    level: 3,
    titleTh: 'เงาร่างสูงยืนจ้องกล้องกลางลาน',
    imagePath: '/assets/cameras/cam01_anom02.jpg',
    hitbox: { x: 54, y: 28, w: 15, h: 46 },
    placeholderKind: 'tall_silhouette',
  },

  // CAM-02: ทางเดิน ชั้น 2
  {
    id: 'cam02_anom01',
    cameraId: 'CAM-02',
    level: 1,
    titleTh: 'ประตูห้องเรียนแง้มเปิดออก',
    imagePath: '/assets/cameras/cam02_anom01.jpg',
    hitbox: { x: 18, y: 32, w: 16, h: 38 },
    placeholderKind: 'door_ajar',
  },
  {
    id: 'cam02_anom02',
    cameraId: 'CAM-02',
    level: 2,
    titleTh: 'รอยเท้าเปียกสีดำเดินหายเข้าไปในทางเดิน',
    imagePath: '/assets/cameras/cam02_anom02.jpg',
    hitbox: { x: 40, y: 66, w: 22, h: 24 },
    placeholderKind: 'wet_footprints',
  },

  // CAM-03: ห้องเรียน 1 ชั้น 2
  {
    id: 'cam03_anom01',
    cameraId: 'CAM-03',
    level: 1,
    titleTh: 'ข้อความ "อย่ามองกล้อง" บนกระดานไวท์บอร์ด',
    imagePath: '/assets/cameras/cam03_anom01.jpg',
    hitbox: { x: 28, y: 22, w: 42, h: 24 },
    placeholderKind: 'whiteboard_text',
  },
  {
    id: 'cam03_anom02',
    cameraId: 'CAM-03',
    level: 3,
    titleTh: 'คนนั่งฟุบหน้าอยู่โต๊ะแถวหลัง',
    imagePath: '/assets/cameras/cam03_anom02.jpg',
    hitbox: { x: 60, y: 52, w: 18, h: 26 },
    placeholderKind: 'crouching_desk',
  },

  // CAM-04: ห้องเรียน 2 ชั้น 2
  {
    id: 'cam04_anom01',
    cameraId: 'CAM-04',
    level: 2,
    titleTh: 'จอคอมพิวเตอร์ติดขึ้นเองเป็นสีแดง',
    imagePath: '/assets/cameras/cam04_anom01.jpg',
    hitbox: { x: 22, y: 44, w: 28, h: 20 },
    placeholderKind: 'red_monitors',
  },
  {
    id: 'cam04_anom02',
    cameraId: 'CAM-04',
    level: 3,
    titleTh: 'มือซีดยื่นออกมาจากใต้โต๊ะครู',
    imagePath: '/assets/cameras/cam04_anom02.jpg',
    hitbox: { x: 64, y: 62, w: 16, h: 22 },
    placeholderKind: 'pale_hand',
  },

  // CAM-05: ทางเดิน ชั้น 3
  {
    id: 'cam05_anom01',
    cameraId: 'CAM-05',
    level: 2,
    titleTh: 'คราบดำไหลซึมออกมาจากใต้ประตู',
    imagePath: '/assets/cameras/cam05_anom01.jpg',
    hitbox: { x: 66, y: 60, w: 20, h: 20 },
    placeholderKind: 'dark_stain_door',
  },
  {
    id: 'cam05_anom02',
    cameraId: 'CAM-05',
    level: 2,
    titleTh: 'สายสิญจน์ปริศนาขึงขวางทางเดิน',
    imagePath: '/assets/cameras/cam05_anom02.jpg',
    hitbox: { x: 30, y: 24, w: 40, h: 18 },
    placeholderKind: 'sacred_thread',
  },

  // CAM-06: ทางเดิน ชั้น 4
  {
    id: 'cam06_anom01',
    cameraId: 'CAM-06',
    level: 2,
    titleTh: 'รอยมือจำนวนมากเกาะอยู่นอกบานกระจก',
    imagePath: '/assets/cameras/cam06_anom01.jpg',
    hitbox: { x: 16, y: 26, w: 20, h: 30 },
    placeholderKind: 'handprints_window',
  },
  {
    id: 'cam06_anom02',
    cameraId: 'CAM-06',
    level: 3,
    titleTh: 'ดวงตาสีขาวสว่างในเงามืดปลายทางเดิน',
    imagePath: '/assets/cameras/cam06_anom02.jpg',
    hitbox: { x: 44, y: 34, w: 14, h: 18 },
    placeholderKind: 'glowing_eyes',
  },

  // CAM-07: ห้องประชุมใหญ่ ชั้น 5
  {
    id: 'cam07_anom01',
    cameraId: 'CAM-07',
    level: 2,
    titleTh: 'เงาคนทอดยาวกลางเวทีทั้งที่ไม่มีใครอยู่',
    imagePath: '/assets/cameras/cam07_anom01.jpg',
    hitbox: { x: 38, y: 46, w: 24, h: 28 },
    placeholderKind: 'shadow_figure',
  },
  {
    id: 'cam07_anom02',
    cameraId: 'CAM-07',
    level: 3,
    titleTh: 'ร่างประหลาดยืนประชิดใต้เลนส์กล้องชั้น 5',
    imagePath: '/assets/cameras/cam07_anom02.jpg',
    hitbox: { x: 34, y: 18, w: 32, h: 58 },
    placeholderKind: 'figure_near_lens',
  },
];

export function getAnomalyById(id: string): AnomalyDef | undefined {
  return ANOMALIES.find((item) => item.id === id);
}
