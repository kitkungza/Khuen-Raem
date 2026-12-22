import { CameraDef } from '../types/game';

export const CAMERAS: CameraDef[] = [
  {
    id: 'CAM-01',
    floor: 2,
    nameTh: 'ทางเดิน ชั้น 2',
    normalImagePath: '/assets/cameras/cam01_normal.jpg',
    preset: 'hallway',
  },
  {
    id: 'CAM-02',
    floor: 2,
    nameTh: 'ห้องเรียน 1 ชั้น 2',
    normalImagePath: '/assets/cameras/cam02_normal.jpg',
    preset: 'classroom_1',
  },
  {
    id: 'CAM-03',
    floor: 2,
    nameTh: 'ห้องเรียน 2 ชั้น 2',
    normalImagePath: '/assets/cameras/cam03_normal.jpg',
    preset: 'classroom_2',
  },
  {
    id: 'CAM-04',
    floor: 3,
    nameTh: 'ห้องคอม 10 ชั้น 3',
    normalImagePath: '/assets/cameras/cam04_normal.jpg',
    preset: 'classroom_2',
  },
  {
    id: 'CAM-05',
    floor: 3,
    nameTh: 'ทางเดิน ชั้น 3 (หน้าคอม 10)',
    normalImagePath: '/assets/cameras/cam05_normal.jpg',
    preset: 'hallway',
  },
  {
    id: 'CAM-06',
    floor: 3,
    nameTh: 'ห้องเครื่องกำเนิดไฟ ชั้น 3',
    normalImagePath: '/assets/cameras/cam06_green.jpg',
    preset: 'hallway',
  },
];

export function getCameraById(id: string): CameraDef {
  return CAMERAS.find((cam) => cam.id === id) ?? CAMERAS[0];
}
