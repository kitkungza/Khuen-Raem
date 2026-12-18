export interface ChapterPreviewShot {
  label: string;
  imagePath: string;
}

export interface ChapterDef {
  id: 'ch1' | 'ch2' | 'ch3' | 'ch4';
  chapterNumber: number;
  code: string;
  titleTh: string;
  buildingNameTh: string;
  taglineTh: string;
  introTh: string;
  shiftTime: string;
  cameraSummary: string;
  difficultyTh: string;
  unlocked: boolean;
  // Drop a dedicated exterior photo at public/assets/chapters/ch1_building06.jpg later and update previewImagePath if desired
  previewImagePath?: string;
  previewShots?: ChapterPreviewShot[];
}

export const CHAPTERS: ChapterDef[] = [
  {
    id: 'ch1',
    chapterNumber: 1,
    code: 'CHAPTER 01',
    titleTh: 'บทที่ 1: อาคาร 6',
    buildingNameTh: 'อาคาร 6 — อาคารคอมพิวเตอร์',
    taglineTh: 'ตึกคอมพิวเตอร์ที่ขึ้นชื่อว่าเฮี้ยนที่สุดในวิทยาลัย',
    introTh:
      'อาคารเรียนแผนกคอมพิวเตอร์เก่าที่เงียบสงัดทันทีหลังพระอาทิตย์ตก มีเสียงเล่าลือเรื่องเงาคนเดินวนหน้าทางเดินชั้น 2–3 จอคอมพิวเตอร์ในห้องปฏิบัติการที่เปิดติดเองกลางดึก และเสียงกรี๊ดลึกลับจากห้องคอม 10 — คืนแรกของ “อัด” ต้องเฝ้ากล้องทั้ง 6 จุดและออกไปซ่อมระบบไฟเมื่อเกิดเหตุขัดข้องให้รอดจนถึง 06:00 น.',
    shiftTime: '23:30 – 06:00 น.',
    cameraSummary: '6 กล้อง (ชั้น 2 – ชั้น 3)',
    difficultyTh: 'ระดับ 1–3 (เปิดให้เล่นแล้ว)',
    unlocked: true,
    previewImagePath: '/assets/cameras/cam05_normal.jpg',
    previewShots: [
      { label: 'หน้าห้องคอม 10 (ชั้น 3)', imagePath: '/assets/cameras/cam05_normal.jpg' },
      { label: 'ห้องคอม 10 (ชั้น 3)', imagePath: '/assets/cameras/cam04_normal.jpg' },
      { label: 'ทางเดินชั้น 2', imagePath: '/assets/cameras/cam01_normal.jpg' },
    ],
  },
  {
    id: 'ch2',
    chapterNumber: 2,
    code: 'CHAPTER 02',
    titleTh: 'บทที่ 2: เขตหวงห้าม',
    buildingNameTh: 'อาคาร ??? — ยังไม่เปิดเผย',
    taglineTh: 'แฟ้มข้อมูลถูกปิดผนึก — กำลังพัฒนา',
    introTh:
      'ข้อมูลอาคารและระบบกล้องวงจรปิดของบทที่ 2 ยังถูกล็อกไว้ในแฟ้มลับของฝ่ายอาคารสถานที่ จะปลดล็อกให้เข้าเวรในอัปเดตถัดไป',
    shiftTime: '00:00 – 06:00 น.',
    cameraSummary: 'CLASSIFIED',
    difficultyTh: 'ล็อกอยู่',
    unlocked: false,
  },
  {
    id: 'ch3',
    chapterNumber: 3,
    code: 'CHAPTER 03',
    titleTh: 'บทที่ 3: เขตหวงห้าม',
    buildingNameTh: 'อาคาร ??? — ยังไม่เปิดเผย',
    taglineTh: 'แฟ้มข้อมูลถูกปิดผนึก — กำลังพัฒนา',
    introTh:
      'ข้อมูลอาคารและระบบกล้องวงจรปิดของบทที่ 3 ยังถูกล็อกไว้ในแฟ้มลับของฝ่ายอาคารสถานที่ จะปลดล็อกให้เข้าเวรในอัปเดตถัดไป',
    shiftTime: '00:00 – 06:00 น.',
    cameraSummary: 'CLASSIFIED',
    difficultyTh: 'ล็อกอยู่',
    unlocked: false,
  },
  {
    id: 'ch4',
    chapterNumber: 4,
    code: 'CHAPTER 04',
    titleTh: 'บทที่ 4: เขตหวงห้าม',
    buildingNameTh: 'อาคาร ??? — ยังไม่เปิดเผย',
    taglineTh: 'แฟ้มข้อมูลถูกปิดผนึก — กำลังพัฒนา',
    introTh:
      'ข้อมูลอาคารและระบบกล้องวงจรปิดของบทที่ 4 ยังถูกล็อกไว้ในแฟ้มลับของฝ่ายอาคารสถานที่ จะปลดล็อกให้เข้าเวรในอัปเดตถัดไป',
    shiftTime: '00:00 – 06:00 น.',
    cameraSummary: 'CLASSIFIED',
    difficultyTh: 'ล็อกอยู่',
    unlocked: false,
  },
];
