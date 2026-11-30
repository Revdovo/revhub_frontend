import { MotorbikeModel, IndividualVehicle, VehicleReview, CrmTask } from '../types';

export const MOCK_MOTORBIKES: MotorbikeModel[] = [
  {
    id: 'mb-01',
    name: 'Honda Air Blade 160 Special',
    nameEn: 'Honda Air Blade 160 Special Edition',
    brand: 'Honda',
    category: 'SCOOTER',
    categoryEn: 'Scooter',
    basePrice: 56690000,
    image: 'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?q=80&w=800&auto=format&fit=crop',
    images: [
      'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?q=80&w=800&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1568772585407-9361f9bf3a87?q=80&w=800&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1558981806-ec527fa84c39?q=80&w=800&auto=format&fit=crop'
    ],
    specs: {
      engineCc: 156.9,
      seatHeightMm: 775,
      wetWeightKg: 114,
      fuelConsumptionL100km: 2.3,
      brakeType: 'ABS 1 kênh',
      trunkVolumeL: 23.2,
      fuelTankL: 4.4,
      maxPower: '11.2 kW / 8.000 rpm'
    },
    highlightReason: 'Phù hợp nam nữ 1m60 - 1m80, trang bị ABS an toàn, dáng xe thể thao hiện đại',
    highlightReasonEn: 'Ideal for 160cm - 185cm riders, equipped with safety ABS, modern sporty styling',
    description: 'Honda Air Blade 160 sở hữu động cơ eSP+ 4 van thế hệ mới, khung xe dập hàn laser thế hệ mới giúp vận hành cực kỳ đầm chắc, tăng tốc nhanh vượt trội và tiết kiệm nhiên liệu.',
    descriptionEn: 'Honda Air Blade 160 features the next-gen eSP+ 4-valve engine and laser-welded chassis for smooth handling, rapid acceleration, and high fuel economy.',
    isActive: true,
    stockAvailable: 12,
    stockReserved: 2,
    year: 2025,
    rating: 4.8,
    reviewsCount: 142,
    isBestSeller: true
  },
  {
    id: 'mb-02',
    name: 'Honda SH 160i ABS 2025',
    nameEn: 'Honda SH 160i ABS 2025',
    brand: 'Honda',
    category: 'SCOOTER',
    categoryEn: 'Scooter',
    basePrice: 92490000,
    image: 'https://images.unsplash.com/photo-1568772585407-9361f9bf3a87?q=80&w=800&auto=format&fit=crop',
    images: [
      'https://images.unsplash.com/photo-1568772585407-9361f9bf3a87?q=80&w=800&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?q=80&w=800&auto=format&fit=crop'
    ],
    specs: {
      engineCc: 156.9,
      seatHeightMm: 799,
      wetWeightKg: 134,
      fuelConsumptionL100km: 2.24,
      brakeType: 'ABS 2 kênh',
      trunkVolumeL: 28.0,
      fuelTankL: 7.8,
      maxPower: '12.4 kW / 8.500 rpm'
    },
    highlightReason: 'Chuẩn dáng quý ông & nữ doanh nhân, chiều cao từ 1m68 trở lên, kết nối Bluetooth My Honda+',
    highlightReasonEn: 'Luxury posture for professionals above 168cm, includes Bluetooth My Honda+ connectivity',
    description: 'Honda SH 160i chuẩn mực tay ga cao cấp châu Âu với cụm đèn LED sắc sảo, công nghệ kiểm soát lực kéo HSTC và hệ thống phanh chống bó cứng ABS 2 kênh uy lực.',
    descriptionEn: 'Honda SH 160i sets the European luxury scooter standard with sharp LED lighting, HSTC traction control, and dual-channel ABS brakes.',
    isActive: true,
    stockAvailable: 5,
    stockReserved: 1,
    year: 2025,
    rating: 4.9,
    reviewsCount: 210,
    isBestSeller: true
  },
  {
    id: 'mb-03',
    name: 'Honda Vision 110 Cao Cấp',
    nameEn: 'Honda Vision 110 Premium',
    brand: 'Honda',
    category: 'SCOOTER',
    categoryEn: 'Scooter',
    basePrice: 32800000,
    image: 'https://images.unsplash.com/photo-1558981806-ec527fa84c39?q=80&w=800&auto=format&fit=crop',
    images: [
      'https://images.unsplash.com/photo-1558981806-ec527fa84c39?q=80&w=800&auto=format&fit=crop'
    ],
    specs: {
      engineCc: 109.5,
      seatHeightMm: 761,
      wetWeightKg: 97,
      fuelConsumptionL100km: 1.85,
      brakeType: 'CBS',
      trunkVolumeL: 18.0,
      fuelTankL: 4.9,
      maxPower: '6.59 kW / 7.500 rpm'
    },
    highlightReason: 'Mẫu xe quốc dân nhẹ nhàng 97kg, yên thấp 761mm lý tưởng cho bạn nữ học sinh, sinh viên, nhân viên văn phòng',
    highlightReasonEn: 'Lightweight 97kg scooter, low 761mm seat ideal for female riders, students & office commuters',
    description: 'Honda Vision là dòng xe tay ga bán chạy hàng đầu tại Việt Nam nhờ trọng lượng nhẹ, thiết kế thời trang thanh thoát và tiết kiệm xăng vượt trội.',
    descriptionEn: 'Honda Vision is a top-selling compact scooter in Vietnam praised for its featherlight weight, sleek styling, and top fuel economy.',
    isActive: true,
    stockAvailable: 20,
    stockReserved: 4,
    year: 2025,
    rating: 4.7,
    reviewsCount: 380,
    isBestSeller: true,
    isNewArrival: true
  },
  {
    id: 'mb-04',
    name: 'Yamaha Exciter 155 VVA ABS',
    nameEn: 'Yamaha Exciter 155 VVA ABS',
    brand: 'Yamaha',
    category: 'MANUAL',
    categoryEn: 'Manual Clutch',
    basePrice: 52500000,
    image: 'https://images.unsplash.com/photo-1609630875171-b1321377ee65?q=80&w=800&auto=format&fit=crop',
    images: [
      'https://images.unsplash.com/photo-1609630875171-b1321377ee65?q=80&w=800&auto=format&fit=crop'
    ],
    specs: {
      engineCc: 155.1,
      seatHeightMm: 795,
      wetWeightKg: 123,
      fuelConsumptionL100km: 2.09,
      brakeType: 'ABS 1 kênh',
      trunkVolumeL: 0,
      fuelTankL: 5.4,
      maxPower: '13.2 kW / 9.500 rpm'
    },
    highlightReason: 'Vua đường phố côn tay 155cc VVA, bộ ly hợp chống trượt Slipper Clutch, phanh ABS chống trượt',
    highlightReasonEn: 'King of street manual clutch 155cc VVA, Assist & Slipper clutch, anti-lock ABS brakes',
    description: 'Yamaha Exciter 155 VVA đem lại cảm giác lái thể thao tốc độ với công nghệ van biến thiên VVA và phanh ABS chống bó cứng.',
    descriptionEn: 'Yamaha Exciter 155 VVA provides a high-revving sporty riding experience with Variable Valve Actuation and ABS safety.',
    isActive: true,
    stockAvailable: 8,
    stockReserved: 3,
    year: 2025,
    rating: 4.8,
    reviewsCount: 165,
    isBestSeller: true
  },
  {
    id: 'mb-05',
    name: 'Honda Winner X 2025 Thể Thao',
    nameEn: 'Honda Winner X 2025 Sport Edition',
    brand: 'Honda',
    category: 'MANUAL',
    categoryEn: 'Manual Clutch',
    basePrice: 50560000,
    image: 'https://images.unsplash.com/photo-1591637333184-19aa84b3e01f?q=80&w=800&auto=format&fit=crop',
    images: [
      'https://images.unsplash.com/photo-1591637333184-19aa84b3e01f?q=80&w=800&auto=format&fit=crop'
    ],
    specs: {
      engineCc: 149.1,
      seatHeightMm: 795,
      wetWeightKg: 122,
      fuelConsumptionL100km: 1.98,
      brakeType: 'ABS 1 kênh',
      trunkVolumeL: 0,
      fuelTankL: 4.5,
      maxPower: '11.5 kW / 9.000 rpm'
    },
    highlightReason: 'Côn tay uy lực tiết kiệm xăng dưới 2.0L/100km, phanh ABS bánh trước và khóa thông minh Smartkey',
    highlightReasonEn: 'Powerful manual clutch under 2.0L/100km fuel use, front ABS and Smartkey security',
    description: 'Honda Winner X thế hệ mới mang phong cách siêu xe thể thao, tối ưu hóa khí động học cùng xích có phốt O-ring siêu bền.',
    descriptionEn: 'The new Honda Winner X inherits superbike aerodynamic styling and ultra-durable O-ring sealed chain technology.',
    isActive: true,
    stockAvailable: 10,
    stockReserved: 0,
    year: 2025,
    rating: 4.6,
    reviewsCount: 110
  },
  {
    id: 'mb-06',
    name: 'Honda Super CUB C125 Hoài Cổ',
    nameEn: 'Honda Super CUB C125 Classic',
    brand: 'Honda',
    category: 'UNDERBONE',
    categoryEn: 'Semi-Automatic',
    basePrice: 86290000,
    image: 'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?q=80&w=800&auto=format&fit=crop',
    images: [
      'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?q=80&w=800&auto=format&fit=crop'
    ],
    specs: {
      engineCc: 123.9,
      seatHeightMm: 780,
      wetWeightKg: 110,
      fuelConsumptionL100km: 1.5,
      brakeType: 'Phanh đĩa',
      trunkVolumeL: 0,
      fuelTankL: 3.7,
      maxPower: '7.2 kW / 7.500 rpm'
    },
    highlightReason: 'Thiết kế hoài cổ huyền thoại, tiêu thụ xăng cực thấp 1.5L/100km, hoàn thiện mạ chrome đẳng cấp',
    highlightReasonEn: 'Legendary vintage design, ultra-low 1.5L/100km fuel consumption, premium chrome details',
    description: 'Super CUB C125 nâng tầm mẫu xe huyền thoại với công nghệ LED toàn bộ, trang bị Smartkey thông minh và mâm đúc tinh xảo.',
    descriptionEn: 'Super CUB C125 elevates the iconic classic with full LED lighting, Smartkey system, and precision cast wheels.',
    isActive: true,
    stockAvailable: 3,
    stockReserved: 1,
    year: 2025,
    rating: 4.9,
    reviewsCount: 88,
    isNewArrival: true
  },
  {
    id: 'mb-07',
    name: 'Honda Lead 125 Cốp Rộng',
    nameEn: 'Honda Lead 125 Big Trunk',
    brand: 'Honda',
    category: 'SCOOTER',
    categoryEn: 'Scooter',
    basePrice: 42790000,
    image: 'https://images.unsplash.com/photo-1568772585407-9361f9bf3a87?q=80&w=800&auto=format&fit=crop',
    images: [
      'https://images.unsplash.com/photo-1568772585407-9361f9bf3a87?q=80&w=800&auto=format&fit=crop'
    ],
    specs: {
      engineCc: 124.8,
      seatHeightMm: 760,
      wetWeightKg: 113,
      fuelConsumptionL100km: 2.16,
      brakeType: 'CBS',
      trunkVolumeL: 37.0,
      fuelTankL: 6.0,
      maxPower: '8.22 kW / 8.500 rpm'
    },
    highlightReason: 'Cốp khổng lồ 37 lít chứa 2 mũ bảo hiểm cả đầu, nắp bình xăng phía trước tiện lợi không cần mở cốp',
    highlightReasonEn: 'Massive 37L underseat storage fits 2 full-face helmets, convenient front fuel lid',
    description: 'Honda Lead 125 sở hữu dung tích cốp cực đại 37L, động cơ eSP+ 4 van vận hành mượt mà, cổng sạc USB tích hợp trong hộc đồ trước.',
    descriptionEn: 'Honda Lead 125 delivers maximum 37L trunk space, smooth eSP+ 4-valve engine, and integrated USB charger.',
    isActive: true,
    stockAvailable: 15,
    stockReserved: 2,
    year: 2025,
    rating: 4.8,
    reviewsCount: 290,
    isBestSeller: true
  },
  {
    id: 'mb-08',
    name: 'Yamaha Grande Hybrid ABS',
    nameEn: 'Yamaha Grande Hybrid ABS',
    brand: 'Yamaha',
    category: 'SCOOTER',
    categoryEn: 'Scooter',
    basePrice: 49500000,
    image: 'https://images.unsplash.com/photo-1558981806-ec527fa84c39?q=80&w=800&auto=format&fit=crop',
    images: [
      'https://images.unsplash.com/photo-1558981806-ec527fa84c39?q=80&w=800&auto=format&fit=crop'
    ],
    specs: {
      engineCc: 124.9,
      seatHeightMm: 790,
      wetWeightKg: 101,
      fuelConsumptionL100km: 1.66,
      brakeType: 'ABS 1 kênh',
      trunkVolumeL: 27.0,
      fuelTankL: 4.4,
      maxPower: '6.0 kW / 6.500 rpm'
    },
    highlightReason: 'Tay ga tiết kiệm nhiên liệu số 1 Việt Nam (1.66L/100km), động cơ Hybrid trợ lực khởi động, trọng lượng nhẹ 101kg',
    highlightReasonEn: 'Top fuel-efficient scooter (1.66L/100km), Hybrid power assist, ultra-light 101kg weight',
    description: 'Yamaha Grande Hybrid mang phong cách Pháp thanh lịch, ứng dụng trợ lực điện Hybrid thông minh giúp xe bốc nhẹ khi bắt đầu di chuyển.',
    descriptionEn: 'Yamaha Grande Hybrid combines French elegant styling with smart Hybrid assist for responsive takeoffs.',
    isActive: true,
    stockAvailable: 9,
    stockReserved: 1,
    year: 2025,
    rating: 4.9,
    reviewsCount: 175
  },
  {
    id: 'mb-09',
    name: 'VinFast Feliz S (Xe Điện 198km)',
    nameEn: 'VinFast Feliz S (Electric 198km)',
    brand: 'VinFast',
    category: 'ELECTRIC',
    categoryEn: 'Electric',
    basePrice: 27000000,
    image: 'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?q=80&w=800&auto=format&fit=crop',
    images: [
      'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?q=80&w=800&auto=format&fit=crop'
    ],
    specs: {
      engineCc: 0,
      seatHeightMm: 770,
      wetWeightKg: 110,
      fuelConsumptionL100km: 0,
      brakeType: 'Phanh đĩa',
      trunkVolumeL: 25.0,
      fuelTankL: 0,
      maxPower: '3.000W Điện'
    },
    highlightReason: 'Chi phí đi lại cực rẻ chỉ 20đ/km, pin LFP di chuyển tới 198km một lần sạc, không khói bụi bảo vệ môi trường',
    highlightReasonEn: 'Ultra-low running costs, LFP battery range up to 198km per charge, zero emission green mobility',
    description: 'VinFast Feliz S là giải pháp di chuyển xanh tối ưu cho đô thị Việt Nam với tiêu chuẩn kháng nước IP67 và tốc độ tối đa 78km/h.',
    descriptionEn: 'VinFast Feliz S offers an optimal eco-friendly urban mobility solution with IP67 waterproofing and 78km/h top speed.',
    isActive: true,
    stockAvailable: 14,
    stockReserved: 2,
    year: 2025,
    rating: 4.7,
    reviewsCount: 130,
    isNewArrival: true
  },
  {
    id: 'mb-10',
    name: 'Vespa Primavera 125 ABS 2025',
    nameEn: 'Vespa Primavera 125 ABS 2025',
    brand: 'Vespa',
    category: 'SCOOTER',
    categoryEn: 'Scooter',
    basePrice: 79200000,
    image: 'https://images.unsplash.com/photo-1568772585407-9361f9bf3a87?q=80&w=800&auto=format&fit=crop',
    images: [
      'https://images.unsplash.com/photo-1568772585407-9361f9bf3a87?q=80&w=800&auto=format&fit=crop'
    ],
    specs: {
      engineCc: 124.5,
      seatHeightMm: 790,
      wetWeightKg: 120,
      fuelConsumptionL100km: 2.2,
      brakeType: 'ABS 1 kênh',
      trunkVolumeL: 16.6,
      fuelTankL: 7.0,
      maxPower: '8.1 kW / 7.750 rpm'
    },
    highlightReason: 'Độc bản phong cách Ý thời thượng, thân xe thép đúc liền khối vô cùng chắc chắn và màu sơn sang trọng',
    highlightReasonEn: 'Iconic Italian fashion icon, solid monocoque steel body, premium luxury finish',
    description: 'Vespa Primavera 125 kết hợp hoàn hảo giữa di sản Ý cổ điển và động cơ i-Get 3 van êm ái, tiết kiệm.',
    descriptionEn: 'Vespa Primavera 125 seamlessly blends classic Italian heritage with smooth, economical i-Get 3V engine technology.',
    isActive: true,
    stockAvailable: 4,
    stockReserved: 0,
    year: 2025,
    rating: 4.8,
    reviewsCount: 95
  },
  {
    id: 'mb-11',
    name: 'Suzuki Satria F150 Fi',
    nameEn: 'Suzuki Satria F150 Fi',
    brand: 'Suzuki',
    category: 'MANUAL',
    categoryEn: 'Manual Clutch',
    basePrice: 53490000,
    image: 'https://images.unsplash.com/photo-1609630875171-b1321377ee65?q=80&w=800&auto=format&fit=crop',
    images: [
      'https://images.unsplash.com/photo-1609630875171-b1321377ee65?q=80&w=800&auto=format&fit=crop'
    ],
    specs: {
      engineCc: 147.3,
      seatHeightMm: 765,
      wetWeightKg: 110,
      fuelConsumptionL100km: 2.51,
      brakeType: 'Phanh đĩa',
      trunkVolumeL: 0,
      fuelTankL: 4.0,
      maxPower: '13.6 kW / 10.000 rpm'
    },
    highlightReason: 'Động cơ DOHC 150cc công suất khủng nhất phân khúc (18.2 mã lực), dáng xe Hyper Underbone nhỏ gọn lách phố cực nhanh',
    highlightReasonEn: 'Peak 18.2hp DOHC 150cc engine in hyper-underbone compact chassis for nimble urban riding',
    description: 'Suzuki Satria F150 Nhập khẩu chính hãng với tỉ số nén cao DOHC 4 van, làm mát bằng dung dịch mang lại khả năng tăng tốc ấn tượng.',
    descriptionEn: 'Suzuki Satria F150 imported model delivers high-compression DOHC 4-valve liquid-cooled acceleration power.',
    isActive: true,
    stockAvailable: 6,
    stockReserved: 1,
    year: 2025,
    rating: 4.7,
    reviewsCount: 72
  },
  {
    id: 'mb-12',
    name: 'Honda WAVE ALPHA 110 2025',
    nameEn: 'Honda WAVE ALPHA 110 2025',
    brand: 'Honda',
    category: 'UNDERBONE',
    categoryEn: 'Semi-Automatic',
    basePrice: 17859000,
    image: 'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?q=80&w=800&auto=format&fit=crop',
    images: [
      'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?q=80&w=800&auto=format&fit=crop'
    ],
    specs: {
      engineCc: 109.1,
      seatHeightMm: 769,
      wetWeightKg: 97,
      fuelConsumptionL100km: 1.72,
      brakeType: 'Phanh đĩa',
      trunkVolumeL: 5.0,
      fuelTankL: 3.7,
      maxPower: '6.46 kW / 7.500 rpm'
    },
    highlightReason: 'Ngon bổ rẻ chỉ hơn 17 triệu, chi phí bảo dưỡng thấp nhất thị trường, hoạt động bền bỉ nồi đồng cối đá',
    highlightReasonEn: 'Extremely affordable under 18M VND, lowest maintenance cost, legendary bulletproof durability',
    description: 'Honda Wave Alpha 110 là dòng xe số phổ thông huyền thoại với khả năng vận hành siêu bền, tiết kiệm nhiên liệu tối ưu.',
    descriptionEn: 'Honda Wave Alpha 110 is the legendary entry-level semi-automatic motorcycle renowned for incredible reliability.',
    isActive: true,
    stockAvailable: 25,
    stockReserved: 5,
    year: 2025,
    rating: 4.6,
    reviewsCount: 520,
    isBestSeller: true
  },
  {
    id: 'mb-13',
    name: 'Yamaha NVX 155 VVA Monster',
    nameEn: 'Yamaha NVX 155 VVA Monster',
    brand: 'Yamaha',
    category: 'SCOOTER',
    categoryEn: 'Scooter',
    basePrice: 55000000,
    image: 'https://images.unsplash.com/photo-1591637333184-19aa84b3e01f?q=80&w=800&auto=format&fit=crop',
    images: [
      'https://images.unsplash.com/photo-1591637333184-19aa84b3e01f?q=80&w=800&auto=format&fit=crop'
    ],
    specs: {
      engineCc: 155.1,
      seatHeightMm: 790,
      wetWeightKg: 125,
      fuelConsumptionL100km: 2.19,
      brakeType: 'ABS 1 kênh',
      trunkVolumeL: 25.0,
      fuelTankL: 5.5,
      maxPower: '11.3 kW / 8.000 rpm'
    },
    highlightReason: 'Mô-tô ga bánh lớn lốp béo 140/70-14 bám đường cực tốt, phuộc bình dầu thể thao, kết nối Y-Connect',
    highlightReasonEn: 'Big wheel maxi-scooter with wide 140/70-14 tires, sub-tank rear suspension, Y-Connect app',
    description: 'Yamaha NVX 155 VVA sở hữu ngoại hình hầm hố của xe đua Moto GP, lốp bản to vượt địa hình êm ái và khoang cốp 25L tiện lợi.',
    descriptionEn: 'Yamaha NVX 155 VVA boasts Moto GP racer styling, wide stability tires, and a spacious 25L trunk.',
    isActive: true,
    stockAvailable: 7,
    stockReserved: 2,
    year: 2025,
    rating: 4.7,
    reviewsCount: 104
  },
  {
    id: 'mb-14',
    name: 'Honda CBR150R ABS 2025',
    nameEn: 'Honda CBR150R ABS 2025',
    brand: 'Honda',
    category: 'MANUAL',
    categoryEn: 'Manual Clutch',
    basePrice: 72290000,
    image: 'https://images.unsplash.com/photo-1609630875171-b1321377ee65?q=80&w=800&auto=format&fit=crop',
    images: [
      'https://images.unsplash.com/photo-1609630875171-b1321377ee65?q=80&w=800&auto=format&fit=crop'
    ],
    specs: {
      engineCc: 149.2,
      seatHeightMm: 788,
      wetWeightKg: 139,
      fuelConsumptionL100km: 2.25,
      brakeType: 'ABS 2 kênh',
      trunkVolumeL: 0,
      fuelTankL: 12.0,
      maxPower: '12.6 kW / 9.000 rpm'
    },
    highlightReason: 'Thuần chất Sportbike phuộc trước Showa SFF-BP ngược (Up side down), ly hợp chống trượt Assist & Slipper',
    highlightReasonEn: 'Pure Sportbike with Showa SFF-BP inverted front forks, Assist & Slipper clutch',
    description: 'Honda CBR150R mang thiết kế thừa hưởng từ đàn anh CBR1000RR-R với dáng ngồi sport cá tính và phanh ABS 2 kênh an toàn đỉnh cao.',
    descriptionEn: 'Honda CBR150R inherits design cues from the CBR1000RR-R superbike with dual-channel ABS security.',
    isActive: true,
    stockAvailable: 3,
    stockReserved: 1,
    year: 2025,
    rating: 4.9,
    reviewsCount: 92,
    isNewArrival: true
  },
  {
    id: 'mb-15',
    name: 'Yamaha Janus 125 Giới Hạn',
    nameEn: 'Yamaha Janus 125 Limited',
    brand: 'Yamaha',
    category: 'SCOOTER',
    categoryEn: 'Scooter',
    basePrice: 29000000,
    image: 'https://images.unsplash.com/photo-1558981806-ec527fa84c39?q=80&w=800&auto=format&fit=crop',
    images: [
      'https://images.unsplash.com/photo-1558981806-ec527fa84c39?q=80&w=800&auto=format&fit=crop'
    ],
    specs: {
      engineCc: 124.9,
      seatHeightMm: 770,
      wetWeightKg: 99,
      fuelConsumptionL100km: 1.87,
      brakeType: 'Phanh đĩa',
      trunkVolumeL: 14.2,
      fuelTankL: 4.2,
      maxPower: '7.0 kW / 8.000 rpm'
    },
    highlightReason: 'Trọng lượng nhẹ dưới 100kg, động cơ Blue Core 125cc vọt nhẹ, kiểu dáng thời trang năng động cho giới trẻ',
    highlightReasonEn: 'Sub-100kg lightweight scooter, responsive 125cc Blue Core engine, vibrant youthful design',
    description: 'Yamaha Janus 125 được thiết kế hướng tới Gen Z năng động với ổ khóa thông minh Smartkey và mặt đồng hồ LCD hiện đại.',
    descriptionEn: 'Yamaha Janus 125 is tailored for dynamic young riders featuring Smartkey system and modern LCD instrumentation.',
    isActive: true,
    stockAvailable: 11,
    stockReserved: 1,
    year: 2025,
    rating: 4.6,
    reviewsCount: 140
  }
];

export const MOCK_INDIVIDUAL_VEHICLES: IndividualVehicle[] = [
  { id: 'vin-101', modelId: 'mb-01', modelName: 'Honda Air Blade 160 Special', vinNumber: 'DEMO-MB01-0001', color: 'Xanh Đen Nhám', status: 'AVAILABLE' },
  { id: 'vin-102', modelId: 'mb-01', modelName: 'Honda Air Blade 160 Special', vinNumber: 'DEMO-MB01-0002', color: 'Xám Bạc', status: 'RESERVED', heldByUser: 'Khách hàng Demo', heldExpiresAt: '2026-10-12T10:00:00Z' },
  { id: 'vin-103', modelId: 'mb-01', modelName: 'Honda Air Blade 160 Special', vinNumber: 'DEMO-MB01-0003', color: 'Đỏ Đen', status: 'SOLD' },
  { id: 'vin-201', modelId: 'mb-02', modelName: 'Honda SH 160i ABS 2025', vinNumber: 'DEMO-MB02-0001', color: 'Trắng Ngọc Trai', status: 'AVAILABLE' },
  { id: 'vin-202', modelId: 'mb-02', modelName: 'Honda SH 160i ABS 2025', vinNumber: 'DEMO-MB02-0002', color: 'Đen Thể Thao', status: 'RESERVED', heldByUser: 'Khách hàng Demo 02', heldExpiresAt: '2026-10-12T14:30:00Z' },
  { id: 'vin-301', modelId: 'mb-03', modelName: 'Honda Vision 110 Cao Cấp', vinNumber: 'DEMO-MB03-0001', color: 'Xanh Dương Pastel', status: 'AVAILABLE' },
  { id: 'vin-302', modelId: 'mb-03', modelName: 'Honda Vision 110 Cao Cấp', vinNumber: 'DEMO-MB03-0002', color: 'Đỏ Nâu', status: 'AVAILABLE' },
  { id: 'vin-401', modelId: 'mb-04', modelName: 'Yamaha Exciter 155 VVA ABS', vinNumber: 'DEMO-MB04-0001', color: 'Xanh GP', status: 'AVAILABLE' },
  { id: 'vin-701', modelId: 'mb-07', modelName: 'Honda Lead 125 Cốp Rộng', vinNumber: 'DEMO-MB07-0001', color: 'Sâm Panh', status: 'AVAILABLE' }
];

export const MOCK_REVIEWS: VehicleReview[] = [
  {
    id: 'rev-01',
    modelId: 'mb-01',
    userName: 'Khách hàng Demo 01',
    avatar: '',
    ratingFuel: 5,
    ratingComfort: 5,
    comment: 'Air Blade 160 vận hành ổn định ở tốc độ 70–80 km/h, mức tiêu thụ thực tế khoảng 2,2 L/100 km.',
    date: '10/08/2026',
    lang: 'vi'
  },
  {
    id: 'rev-01-en',
    modelId: 'mb-01',
    userName: 'Demo customer 01',
    avatar: '',
    ratingFuel: 5,
    ratingComfort: 5,
    comment: 'The Air Blade 160 feels stable at 70–80 km/h, with real-world fuel use around 2.2 L/100 km.',
    date: '10/08/2026',
    lang: 'en'
  },
  {
    id: 'rev-02',
    modelId: 'mb-03',
    userName: 'Khách hàng Demo 02',
    avatar: '',
    ratingFuel: 5,
    ratingComfort: 4,
    comment: 'Dắt xe Vision khá nhẹ nhàng. Xe dễ điều khiển và phù hợp cho những chuyến đi phố hằng ngày.',
    date: '08/08/2026',
    lang: 'vi'
  },
  {
    id: 'rev-02-en',
    modelId: 'mb-03',
    userName: 'Demo customer 02',
    avatar: '',
    ratingFuel: 5,
    ratingComfort: 4,
    comment: 'The Honda Vision feels light to handle and comfortable for everyday city rides.',
    date: '08/08/2026',
    lang: 'en'
  },
  {
    id: 'rev-03',
    modelId: 'mb-02',
    userName: 'Khách hàng Demo 03',
    avatar: '',
    ratingFuel: 4,
    ratingComfort: 5,
    comment: 'SH 160i có tư thế lái thoải mái. Đội ngũ đại lý làm giấy tờ đăng ký biển số nhanh gọn.',
    date: '05/08/2026',
    lang: 'vi'
  },
  {
    id: 'rev-03-en',
    modelId: 'mb-02',
    userName: 'Demo customer 03',
    avatar: '',
    ratingFuel: 4,
    ratingComfort: 5,
    comment: 'SH 160i upright posture feels upright and commanding. The dealership handled full registration very fast.',
    date: '05/08/2026',
    lang: 'en'
  }
];

export const MOCK_CRM_TASKS: CrmTask[] = [
  {
    id: 'task-01',
    customerName: 'Khách hàng Demo 01',
    phone: '0000000003',
    taskType: 'MAINTENANCE_OIL',
    description: 'Khách mua xe Air Blade 160 được 1 tháng (500km) -> Cần gọi nhắc thay dầu máy & dầu lặp lần đầu.',
    dueDate: '12/08/2026',
    status: 'PENDING'
  },
  {
    id: 'task-02',
    customerName: 'Khách hàng Demo 02',
    phone: '0000000004',
    taskType: 'FOLLOW_UP_LEAD',
    description: 'Khách quan tâm xe Grande Hybrid tuần trước nhưng còn cân nhắc tài chính. Tư vấn thêm gói trả góp 0%.',
    dueDate: '12/08/2026',
    status: 'PENDING'
  },
  {
    id: 'task-03',
    customerName: 'Khách hàng Demo 03',
    phone: '0000000005',
    taskType: 'HANDOVER_REMINDER',
    description: 'Lịch hẹn bàn giao xe SH 160i lúc 15:00 hôm nay tại đại lý Bách Khoa.',
    dueDate: '12/08/2026',
    status: 'COMPLETED'
  }
];
