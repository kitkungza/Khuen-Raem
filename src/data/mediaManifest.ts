export interface DialogueLine {
  speaker: string;
  text: string;
  durationMs: number;
}

export const VIDEO_PATHS = {
  intro: '/assets/videos/intro_interview.mp4',
  endingWin: '/assets/videos/ending_win.mp4',
  endingSanity: '/assets/videos/ending_sanity.mp4',
  endingCctvFail: '/assets/videos/ending_cctv_fail.mp4',
} as const;

export const AUDIO_PATHS = {
  ambient: '/assets/audio/ambient_night.mp3',
  heartbeat: '/assets/audio/heartbeat.mp3',
  heartbeatFast: '/assets/audio/heartbeat_fast.mp3',
  footstep: '/assets/audio/footstep.mp3',
  static: '/assets/audio/static.mp3',
  tvGlitch: '/assets/audio/static.mp3',
  tvNoise: '/assets/audio/tv_noise.mp3',
  alert: '/assets/audio/alert.mp3',
  coffee: '/assets/audio/coffee.mp3',
  breaker: '/assets/audio/breaker.mp3',
  cameraTune: '/assets/audio/camera_tune.mp3',
  jumpscare: '/assets/audio/jumpscare.mp3',
  jump01: '/assets/audio/jump01.mp3',
  cat: '/assets/audio/cat.mp3',
  knock: '/assets/audio/knock.mp3',
  kontoodluk: '/assets/audio/kontoodluk.mp3',
  wangweng: '/assets/audio/wangweng.mp3',
  paper: '/assets/audio/paper.mp3',
  generator: '/assets/audio/generator.mp3',
  longgirlscream: '/assets/audio/longgirlscream.mp3',
  scream: '/assets/audio/scream.mp3',
  wind: '/assets/audio/wind.mp3',
} as const;

export type AudioKey = keyof typeof AUDIO_PATHS;

export const FIELD_GHOST_IMAGE = '/assets/field/ghost_silhouette.jpg';
export const FIELD_PEEK_GHOST_IMAGE = '/assets/field/ghost_peek_edge.jpg';
export const FIELD_JUMPSCARE_IMAGE = '/assets/field/field_jumpscare.jpg';
export const BREAKER_PANEL_OPEN_IMAGE = '/assets/field/breaker_panel_open.jpg';
export const CAMERA_BOX_OPEN_IMAGE = '/assets/field/camera_box_open.jpg';
export const GENERATOR_PANEL_OPEN_IMAGE = '/assets/field/generator_panel_open.jpg';

export const INTRO_FALLBACK_LINES: DialogueLine[] = [
  {
    speaker: 'HR (กฤษดา)',
    text: 'สวัสดีครับ คุณอัด วันนี้มาสัมภาษณ์ตำแหน่งงาน รปภ. ใช่ไหมครับ',
    durationMs: 3600,
  },
  {
    speaker: 'อัด (ผู้เล่น)',
    text: 'ใช่ครับ',
    durationMs: 2200,
  },
  {
    speaker: 'HR (กฤษดา)',
    text: 'ผมจะถามแค่ไม่กี่ข้อ อย่างแรกคุณพอมีความสามารถด้านไฟฟ้าหรือการซ่อมกล้องไหมครับ',
    durationMs: 4200,
  },
  {
    speaker: 'อัด (ผู้เล่น)',
    text: 'มีครับ ผมเรียนไฟฟ้ามาครับ สามารถซ่อมของใช้ไฟฟ้าได้อยู่ครับ',
    durationMs: 3800,
  },
  {
    speaker: 'HR (กฤษดา)',
    text: 'ดีครับ ผมถามข้อสุดท้าย คุณเชื่อเรื่องสิ่งลี้ลับไหม',
    durationMs: 3500,
  },
  {
    speaker: 'อัด (ผู้เล่น)',
    text: 'อืมม... ผมไม่ค่อยเชื่อสักเท่าไหร่ครับ',
    durationMs: 3400,
  },
  {
    speaker: 'HR (กฤษดา)',
    text: 'งั้นดีครับ เริ่มงานพรุ่งนี้เลย',
    durationMs: 3000,
  },
];

export const ENDING_FALLBACK_META = {
  ending_win: {
    badge: 'SHIFT COMPLETE // 06:00 AM',
    titleTh: 'รอดพ้นคืนแรก ณ อาคาร 6',
    lines: [
      '06:00 น. เสียงนาฬิกาบอกเวลาออกกะดังขึ้นทั่วป้อมยาม',
      'แต่หน้าจอกล้อง CAM-06 โถงบันได ชั้น 3 กลับบันทึกภาพบางอย่างทิ้งไว้ก่อนระบบตัดดับ...',
      '[ปลดล็อกปมปริศนาอาคาร 6 — โปรดติดตามต่อใน "คืนแรม" บทที่ 2]',
    ],
  },
  ending_sanity: {
    badge: 'SANITY DEPLETED // CODE RED',
    titleTh: 'สติแตกกลางความมืด',
    lines: [
      'หัวใจเต้นถี่รัวจนแทบหยุด ภาพรอบตัวพร่ามัวด้วยเงาดำที่โผล่เข้ามาใกล้ทุกที',
      'ร่างของอัดทรุดลงในอาคาร 6 ก่อนรุ่งสาง... ทิ้งไว้เพียงไฟฉายที่ยังเปิดค้างอยู่บนพื้น',
      '[จบแบบพิเศษ: ค่าสติหมด (Ending — Sanity Zero)]',
    ],
  },
  ending_cctv_fail: {
    badge: 'SECURITY BREACH // CCTV PROTOCOL FAILED',
    titleTh: 'ละเลยความผิดปกติในอาคาร 6',
    lines: [
      'หน้าจอมอนิเตอร์ดับวูบพร้อมสัญญาณเตือนสีแดงฉานเต็มห้องป้อมยาม',
      'สิ่งที่ซ่อนอยู่ในกล้องวงจรปิดไม่ได้อยู่แค่ในจออีกต่อไป...',
      '[จบแบบล้มเหลว: รายงานผิดหรือเพิกเฉยสิ่งผิดปกติเกิน 5 ครั้ง]',
    ],
  },
} as const;
