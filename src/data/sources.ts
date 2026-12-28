export type SourceKind = "วารสารวิชาการ" | "สถาบันการศึกษา" | "หน่วยงานรัฐ" | "องค์กรวิชาชีพ" | "สื่อ" | "สารานุกรม" | "บันทึกอิสระ";

export interface Source {
  title: string;
  by: string;
  kind: SourceKind;
  url: string;
  /** ใช้อ้างเรื่องอะไรในเว็บนี้ */
  use: string;
}

const th = (page: string) => `https://th.wikipedia.org/wiki/${encodeURIComponent(page)}`;
const mfu = "https://sites.google.com/mfu.ac.th/chiangrai/place/wat/";

export const sources = {
  "cmu-town": {
    title: "พัฒนาการของเมืองเชียงรายภายใต้การวางผังเมืองสมัยใหม่",
    by: "ณัฐกร วิทิตานนท์, วารสารรัฐศาสตร์และรัฐประศาสนศาสตร์ 12(2) 2564",
    kind: "วารสารวิชาการ",
    url: "https://so05.tci-thaijo.org/index.php/polscicmujournal/article/download/216200/171539/907712",
    use: "กำแพงเมือง เมืองร้าง การฟื้นเมือง ถนน และศาลากลางหลังเดิม",
  },
  "su-chiangrung": {
    title: "“เวียงเชียงรุ้ง” ชุมชนบนเส้นทางการค้าในเขตภาคเหนือตอนบน: ศึกษาจากเครื่องปั้นดินเผาเวียงเชียงรุ้ง",
    by: "อุษณีย์ ธงไชย, วารสารมหาวิทยาลัยศิลปากร ฉบับภาษาไทย 35(2) 2558",
    kind: "วารสารวิชาการ",
    url: "https://so05.tci-thaijo.org/index.php/sujthai/article/download/39071/32355/88988",
    use: "คูเมืองสามชั้น จารึก และกลองมโหระทึกจากเวียงหนองหล่ม",
  },
  "jcbs-pa-sak": {
    title: "การตีความแนวคิดจักรวาลวิทยาเจดีย์ของวัดป่าสักเชียงแสน",
    by: "Pathompong Buchabutara และ PhraBaidika Saengtham Supañño, Journal of Contemporary Buddhist Society 4(2) 2568",
    kind: "วารสารวิชาการ",
    url: "https://so11.tci-thaijo.org/index.php/JCBS/article/download/2402/878/16704",
    use: "ขนาดและรูปแบบเจดีย์วัดป่าสัก",
  },
  khuangpaya: {
    title: "ชาวเชียงแสนย้ายแผ่นดิน",
    by: "ภูเดช แสนสา, วารสารข่วงผญา",
    kind: "วารสารวิชาการ",
    url: "https://so06.tci-thaijo.org/index.php/khuangpaya/article/download/235872/161987/802687",
    use: "การตีเมืองเชียงแสน พ.ศ. 2347 และการย้ายผู้คน",
  },
  mangraisan: {
    title: "บทความเรื่องตำนานหนองเล็งทราย (กล่าวถึงตำนานเวียงหนองหล่ม)",
    by: "วารสารมังรายสาร มหาวิทยาลัยราชภัฏเชียงราย",
    kind: "วารสารวิชาการ",
    url: "https://so04.tci-thaijo.org/index.php/mrsj/article/download/245386/167001",
    use: "สถานะของเรื่องเวียงหนองหล่มในฐานะตำนาน",
  },
  "mfu-kaew": { title: "วัดพระแก้ว", by: "ฐานข้อมูลท้องถิ่นจังหวัดเชียงราย มหาวิทยาลัยแม่ฟ้าหลวง", kind: "สถาบันการศึกษา", url: `${mfu}วดพระแกว`, use: "ขนาดฐานเจดีย์ ปีสร้างอุโบสถ ปีขึ้นทะเบียน" },
  "mfu-sing": { title: "วัดพระสิงห์", by: "ฐานข้อมูลท้องถิ่นจังหวัดเชียงราย มหาวิทยาลัยแม่ฟ้าหลวง", kind: "สถาบันการศึกษา", url: `${mfu}วดพระสงห`, use: "ปีสร้างอุโบสถ ตำแหน่งและสีของเจดีย์" },
  "mfu-chomthong": {
    title: "วัดพระธาตุดอยจอมทอง (วัดดอยทอง)",
    by: "ฐานข้อมูลท้องถิ่นจังหวัดเชียงราย มหาวิทยาลัยแม่ฟ้าหลวง",
    kind: "สถาบันการศึกษา",
    url: `${mfu}วดพระธาตดอยจอมทอง-วดดอยทอง`,
    use: "เรื่องตามพงศาวดารโยนก รูปทรงและความสูงของพระธาตุ",
  },
  "mfu-ngam": { title: "วัดงำเมือง", by: "ฐานข้อมูลท้องถิ่นจังหวัดเชียงราย มหาวิทยาลัยแม่ฟ้าหลวง", kind: "สถาบันการศึกษา", url: `${mfu}วดงำเมอง`, use: "รูปทรงเจดีย์ที่เรียกว่ากู่พญามังราย" },
  "payap-tung": {
    title: "พระบรมธาตุดอยตุง จังหวัดเชียงราย",
    by: "ศูนย์สารสนเทศภาคเหนือ มหาวิทยาลัยพายัพ",
    kind: "สถาบันการศึกษา",
    url: "https://library.payap.ac.th/webin/NTIC/province/images/pdf/พระบรมธาตุดอยตุง_จังหวัดเชียงราย.pdf",
    use: "การบูรณะ พ.ศ. 2470 และองค์ครอบ พ.ศ. 2516",
  },
  "sac-kitti": { title: "พระธาตุจอมกิตติ", by: "ฐานข้อมูลศิลปกรรมในเอเชียตะวันออกเฉียงใต้ ศูนย์มานุษยวิทยาสิรินธร", kind: "หน่วยงานรัฐ", url: "https://seaarts.sac.or.th/artwork/968", use: "ปีบูรณะและอายุตามรูปแบบศิลปะ" },
  "onep-pa-sak": { title: "วัดป่าสัก", by: "ฐานข้อมูลแหล่งศิลปกรรม สำนักงานนโยบายและแผนทรัพยากรธรรมชาติและสิ่งแวดล้อม", kind: "หน่วยงานรัฐ", url: "https://culturalenvi.onep.go.th/index.php/site/detail/139", use: "ข้อมูลประกอบวัดป่าสัก" },
  "asa-tung": {
    title: "พระธาตุดอยตุง รางวัลอนุรักษ์ศิลปสถาปัตยกรรมดีเด่น พ.ศ. 2552",
    by: "สมาคมสถาปนิกสยาม ในพระบรมราชูปถัมภ์",
    kind: "องค์กรวิชาชีพ",
    url: "https://asaconservationaward.com/index.php/2016-06-13-15-22-21/temple2552/219-governor-watphrathatdoitung-chiangrai-province",
    use: "การรื้อองค์ครอบและคืนรูปแบบเดิม",
  },
  "tf-kalong": { title: "Wiang Kalong: Earthenware from the City of Lost Crows", by: "Thailand Foundation", kind: "องค์กรวิชาชีพ", url: "https://thailandfoundation.or.th/?p=1110", use: "ชนิด ขนาด อายุ และจำนวนเตา" },
  "matichon-ku": {
    title: "นักวิชาการอิสระเผย ไม่มีหลักฐานจากเอกสารชั้นต้นระบุถึงการสร้างกู่พญามังรายที่เชียงราย",
    by: "มติชนออนไลน์ 26 มกราคม 2561",
    kind: "สื่อ",
    url: "https://www.matichon.co.th/local/arts-culture/news_817112",
    use: "ข้อโต้แย้งเรื่องกู่พญามังราย",
  },
  "cmnews-pa-sak": { title: "ความเป็นมาเจดีย์ทรงมณฑป วัดป่าสัก", by: "เชียงใหม่นิวส์", kind: "สื่อ", url: "https://www.chiangmainews.co.th/100lanna/3530402/", use: "ขนาดวิหารและการขุดแต่ง" },
  "mgr-luang": { title: "วัดพระธาตุเจดีย์หลวง เชียงแสน", by: "ผู้จัดการออนไลน์", kind: "สื่อ", url: "https://mgronline.com/travel/detail/9660000055022", use: "หลังคาคลุมวิหาร พ.ศ. 2566" },
  "naewna-ngao": { title: "วัดพระธาตุผาเงา", by: "แนวหน้า", kind: "สื่อ", url: "https://www.naewna.com/lady/729011", use: "พระธาตุเก่าสามองค์ในวัด" },
  "wiki-saen": { title: "เมืองเชียงแสน", by: "วิกิพีเดียภาษาไทย", kind: "สารานุกรม", url: th("เมืองเชียงแสน"), use: "ความยาวกำแพง คูเมือง และลำดับเหตุการณ์" },
  "wiki-list": { title: "รายชื่อโบราณสถานในจังหวัดเชียงราย (รวบรวมจากทะเบียนกรมศิลปากร)", by: "วิกิพีเดียภาษาไทย", kind: "สารานุกรม", url: th("รายชื่อโบราณสถานในจังหวัดเชียงราย"), use: "เลขทะเบียน วันที่ประกาศ และพิกัดโดยประมาณ" },
  "wiki-sing": { title: "Wat Phra Sing, Chiang Rai", by: "Wikipedia", kind: "สารานุกรม", url: "https://en.wikipedia.org/wiki/Wat_Phra_Sing,_Chiang_Rai", use: "ปีสร้างวิหารหลังปัจจุบัน" },
  "wiki-thong": { title: "Wat Phra That Doi Chom Thong", by: "Wikipedia", kind: "สารานุกรม", url: "https://en.wikipedia.org/wiki/Wat_Phra_That_Doi_Chom_Thong", use: "การย้ายเสาสะดือเมือง พ.ศ. 2535" },
  "gtk-ngao": { title: "ประวัติวัดพระธาตุผาเงา", by: "GotoKnow", kind: "บันทึกอิสระ", url: "https://www.gotoknow.org/posts/292149", use: "ที่มาของชื่อวัด" },
} satisfies Record<string, Source>;

export type SourceId = keyof typeof sources;
