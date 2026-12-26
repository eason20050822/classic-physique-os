import { categories, type Equipment } from '@/types'

const category = categories[3]

const items: Equipment[] = [
  {
    id: 'leg-extension',
    name: '腿屈伸',
    en: 'Seated Leg Extension',
    category,
    line: '凸轮传动',
    simple: '先把膝盖外侧对准机轴，再用小腿前侧托起滚垫，伸到接近直腿后慢慢放回。',
    mechanics:
      '凸轮转动时，拉索的作用线到机轴的垂直距离会变，同一档在不同膝角下产生的阻力矩也会变。小腿抬到水平时，自重对膝的力矩较大，整台机的阻力峰值还要看凸轮形状。',
    fit: '大腿长就把靠背向后移，短则往前移，让膝窝略过座沿，膝外侧大致对准轴标。滚垫可调时，小腿长就调远、短就调近，垫面落在踝上方，给脚背留空。',
    bias: '屈膝越深，股四头肌在膝端拉得越长。若靠背能调倾角，略向后倾并稳住骨盆可进一步拉长跨髋的股直肌。只调座深时，仍以膝轴对齐为准。',
    modifications:
      '先用轻档试起始角。若刚发力臀部就要离座，改从屈膝较浅的一档开始。Hammer Strength Select 部分版本的滚垫位置固定，若脚背受压就换机。',
    safety:
      '试抬时若滚垫明显滑向脚背，放稳配重后复查座深和滚垫位置。膝前刺痛或伸直时只能猛撞限位，就停下减重、缩短行程。',
    checks: ['膝外侧对齐轴标', '膝窝不压座沿', '滚垫避开脚背', '轻档伸膝时臀部不离座'],
    source:
      'https://www.lifefitness.com/en-us/catalog/strength-training/selectorized/hammer-strength-select-leg-extension',
  },
  {
    id: 'seated-curl',
    name: '坐姿腿弯举',
    en: 'Seated Leg Curl',
    category,
    line: '凸轮传动',
    simple: '坐到底，压垫贴稳大腿，脚跟带着下方滚垫往座位底下勾，再慢慢伸膝。',
    mechanics:
      '下滚垫把小腿推向伸直，上压垫限制大腿抬起。凸轮和连杆把配重传到下滚垫，改变膝在各角度要克服的力矩，腿后侧拉得最紧时未必最难勾动。',
    fit: '大腿长就加深座位，短就把靠背前移，膝外侧对准转轴。小腿长把下滚垫调远，短就调近，让它托在踝上方。最后降下上压垫，贴住膝盖上方的大腿正面。',
    bias: '坐姿屈髋、膝接近伸直时，跨髋又跨膝的腘绳肌两端都被拉长。想在这个位置练控制，回程时保持臀部贴座，能稳住再多伸一点膝。',
    modifications:
      '有起始角调节时，先选膝略弯的一档。若伸腿时骨盆往后卷，换到膝再弯一点的起点，别继续压紧大腿。记下座深、压垫和起始档，换重量时沿用。',
    safety:
      '上垫压到髌骨或大腿发麻，慢慢送回下滚垫，等配重落稳再抬上垫。重新调整后大腿仍会被带离座面，换一台压垫更合身的机型。',
    checks: ['靠背锁定，臀部坐实', '压垫不盖住膝盖', '下滚垫同时托住两腿', '伸膝时骨盆不后卷'],
    source:
      'https://www.lifefitness.com/en-us/catalog/strength-training/selectorized/hammer-strength-select-seated-leg-curl',
  },
  {
    id: 'lying-curl',
    name: '俯卧腿弯举',
    en: 'Prone Leg Curl',
    category,
    line: '凸轮传动',
    simple: '趴稳后让膝盖刚好露出垫边，双脚跟一起往臀部勾，髋部快要离垫就停。',
    mechanics:
      '滚垫沿机轴画弧，阻力把膝往伸直方向拉。俯卧时小腿接近水平，自重已在阻碍屈膝，勾至小腿竖直时这部分力矩接近零。凸轮仍可继续给膝施加阻力。',
    fit: '前后移动身体，让膝外侧对着机轴，髋部顺着床垫折角。小腿长就伸长滚垫臂，短就缩短，让滚垫贴小腿后侧、略高于踝。固定臂若顶着脚跟就换机。',
    bias: '折角床垫让髋保留少量弯曲。与坐姿相比，跨髋的腘绳肌通常从较短的位置起步，脚跟勾高时又在膝端缩短。股二头肌短头只跨膝，髋角对它影响较小。',
    modifications:
      '握住胸垫下的手柄，试勾一趟。若一开始就要挺腰才能带动滚垫，先减一档，再试膝稍弯的起点。不要在腹下塞松散垫块改变床面角度。',
    safety:
      '保持髋前侧贴垫。若每次勾高都得抬臀，先把终点设在骨盆开始动之前。滚垫磨到跟腱或膝盖被垫边顶住时，停机重调。',
    checks: ['膝盖能自由弯曲', '滚垫不压脚跟', '双手握稳前把', '两侧髋骨始终贴垫'],
    source:
      'https://www.lifefitness.com/en-us/catalog/strength-training/selectorized/hammer-strength-select-leg-curl',
  },
  {
    id: 'standing-curl',
    name: '站姿腿弯举',
    en: 'Standing Single-Leg Curl',
    category,
    line: '弧形杠杆',
    simple: '一只脚踩稳平台，双手扶把，另一侧大腿保持不动，把脚跟往同侧臀下勾。',
    mechanics:
      '小腿推着摆臂绕机轴转，滚垫给膝施加伸直方向的力矩。挂片式的阻力矩随配重片中心到轴的水平距离变化，插片式还受传动比影响。支撑腿稳住骨盆，避免蹬地借力。',
    fit: '以 TECA SP120 为例，平台和滚垫能分开调。站稳后工作膝高过轴标就降低平台，低于轴标就升高。小腿长把滚垫调远，短就调近，让它贴在踝后上方。',
    bias: '保持髋角相同，膝越弯，腘绳肌在膝端越短。比较左右腿时，让两侧裤腰始终等高，且每次都从同一个膝角开始，避免把转髋多勾的距离算进去。',
    modifications:
      '将胸托调到能自然扶把、双肩放松的位置。用原机限位选出脚尖能避开平台的行程，先试较难控制的一侧，换腿时沿用相同的活动范围。',
    safety:
      '工作脚擦到平台时，先把配重放稳，复查站位和起点。若必须踮起支撑脚或扭腰才能让开摆臂，改用坐姿腿弯举。换边前让摆臂完全停下。',
    checks: ['整只支撑脚踩稳', '工作膝与转轴同高', '脚尖不刮平台', '两侧裤腰等高'],
    source: 'https://tecafitness.com/en/equipment/sp120-standing-leg-curl-en/',
  },
  {
    id: 'hip-thrust',
    name: '臀推机',
    en: 'Plate-Loaded Hip Thrust',
    category,
    line: '弧形杠杆',
    simple: '上背靠稳，固定带横过大腿根部的折痕，双脚踩住踏板，把臀抬到肩、髋、膝接近一线。',
    mechanics:
      '挂片臂绕机轴转，配重片中心到轴的水平距离决定片重产生的力矩。固定带的牵引角度、背垫和脚位又会改变髋的负荷。带连杆的型号可能在不同位置最吃力。',
    fit: '长腿先试离座位远些的脚位，短腿先试近些。抬到顶部，从侧面看小腿接近竖直，脚跟仍能踩实。上背应能靠住圆垫，若顶到颈部就重新就位。',
    bias: '下放屈髋时臀大肌拉长，抬至髋伸直时缩短。顶端能稳停一拍就够了，别为了抬得更高而掀起肋骨。臀部收得紧也不能说明这里的阻力最大。',
    modifications:
      'Hammer Strength PL-GLD 的空臂已有约 20 公斤起始阻力。先不挂片，按机身图示选原配带环，摊平宽垫，试到髋一抬就能平顺带动机臂。',
    safety:
      '检查带环缝线和固定点。固定带滑向腹部或脚跟翘起时，受控放回，确认机臂已有支撑才解带。空臂也无法稳稳放回，可先练地板臀桥。',
    checks: ['固定带缝线完整，平贴髋部', '两侧装片对称', '上背有支撑，后颈留空', '空载能平稳起落'],
    source:
      'https://www.lifefitness.com/en-us/catalog/strength-training/plate-loaded/hammer-strength-plate-loaded-glute-drive',
  },
  {
    id: 'hip-combo',
    name: '髋内收外展机',
    en: 'Hip Adduction / Abduction Machine',
    category,
    line: '弧形杠杆',
    simple: '想夹腿就把垫子放在大腿内侧，想推开就放在外侧。坐稳后用两条大腿一起推垫。',
    mechanics:
      '两条机臂绕座下转轴开合。选内收时垫子把腿往外推，选外展时方向相反。髋到垫面作用力线的垂直距离、机臂角度和传动比都会改变实际阻力矩。',
    fit: '坐在靠背中央，双侧坐骨均匀压座。Precor Vitality VSL008BP 有两档脚托，长腿试远档，短腿试近档。让腿垫贴近膝盖上方的大腿侧面，避开膝旁骨突。',
    bias: '内收练大腿内侧，起点开得越宽，内收肌通常越长。外展时臀中肌等协同把腿推开，骨盆开始侧倾就到头了。两种模式分开记录起点和重量。',
    modifications:
      '等配重落稳，按标识切换方向并转好两侧腿垫。先用轻档试动，确认目标方向能带起配重，再调起始开度。能从起点平稳推开或夹回，再扩大范围。',
    safety:
      '用进出手柄调整开度，手指避开两垫之间和座下连杆。腹股沟突然牵痛或髋前夹痛时，缓慢回到支撑位，按图示收拢机臂再起身。',
    checks: ['两边垫面方向匹配', '双脚都有支撑', '起始角锁定', '左右坐骨不离座'],
    source: 'https://static.precor.com/sell-sheet/all/VSL/VSL008BP-Inner-Outer-Thigh-ENG.pdf',
  },
  {
    id: 'standing-calf',
    name: '站姿提踵',
    en: 'Standing Calf Raise',
    category,
    line: '弧形杠杆',
    simple: '肩膀顶稳软垫，前脚掌踩实、脚跟悬空，双膝保持自然伸直，让两只脚跟一起升降。',
    mechanics:
      '摆臂式肩垫沿小弧线移动，踏板从前脚掌向上托，给踝关节一个让脚背靠近小腿的力矩。小腿后侧发力将脚跟抬起。导轨款的肩垫路径不同，换机先试轻档。',
    fit: '长腿者调高肩垫，短腿者调低，以微屈膝就能钻到垫下为准。前掌最宽的一排踩稳后伸腿，确认肩垫能随身体升起，降脚跟时也有余量，颈部留空。',
    bias: '同样的踝角下，膝接近伸直时，跨膝的腓肠肌比屈膝时更长。想加强小腿上部，回落时放低脚跟，保持膝角不变，别靠弯膝再蹬直来举起肩垫。',
    modifications:
      'Hammer Strength HS-SC 有九档肩垫高度。若脚跟还没降到舒适下限，配重就已落底，先退出再把肩垫降一档试试。不要往踏板上叠杠铃片。',
    safety:
      '开练前擦干防滑面和鞋底。脚掌向外翻、前掌打滑或跟腱刺痛时，握紧扶手并屈膝让配重落稳，再从肩垫下退出。底部避免借弹性反跳。',
    checks: ['肩垫高度销入孔', '前掌内外两侧都踩实', '双脚跟下方留空', '屈膝能让配重落稳'],
    source:
      'https://www.lifefitness.com/en-us/catalog/strength-training/selectorized/hammer-strength-select-standing-calf',
  },
  {
    id: 'seated-calf',
    name: '坐姿提踵',
    en: 'Plate-Loaded Seated Calf Raise',
    category,
    line: '弧形杠杆',
    simple: '把大腿伸进压垫下方，前脚掌踩稳，先抬脚跟卸掉支架上的力，再操作释放手柄。',
    mechanics:
      '配重片绕支点转，片心到支点的水平距离决定片重产生的力矩。Hammer Strength PL-CALF 的座位也随动，部分体重会参与负荷。与固定座机型相比，即使挂片相同，脚下感受也会不同。',
    fit: '坐稳后让膝弯约 90°，小腿接近竖直。小腿长就升高压垫，短就调低，使其贴住靠膝的大腿，避开髌骨。抬脚跟时压垫应随即升起，前脚掌仍完整贴板。',
    bias: '屈膝使腓肠肌在膝端缩短。比目鱼肌只跨踝，脚跟下降时仍会拉长。坐姿适合练屈膝提踵，直膝站姿也能练到比目鱼肌。',
    modifications:
      '空机先练一遍解锁和回挂，记住手柄位置。如果提到最高还不能让支架松开，放稳后检查压垫是否过高。按厂家要求装片并固定，别借手臂硬拉压垫。',
    safety:
      '收组时留出再提起一次的余力，抬高脚跟、复位支架，缓慢放下直至支架承重，再抽出双腿。回挂困难时扶稳并呼叫协助，手别伸到杠杆下。',
    checks: ['前掌稳踩，脚跟留空', '压垫贴大腿，避开膝盖', '空机能顺利回挂', '支架承重后再抽腿'],
    source:
      'https://www.lifefitness.com/en-us/catalog/strength-training/plate-loaded/plate-loaded-seated-calf-raise',
  },
  {
    id: 'ghd',
    name: '臀腿挺身架',
    en: 'Glute-Ham Developer (GHD)',
    category,
    line: '人体支撑',
    simple: '踩牢脚板，让上下滚筒固定脚踝，膝上方的大腿贴住弧垫。先小幅前倾，试着屈膝拉回。',
    mechanics:
      '脚板和滚筒固定小腿远端，大腿沿弧垫滚动，支撑点会移动。身体接近水平时，上身重力线往往离膝较远，腘绳肌要提供更大的屈膝力矩才能把人拉回。',
    fit: '小腿长把脚板组件向后移，短就向弧垫靠近。屈膝约 90° 立起，确认脚掌能压住脚板，膝上方有支撑。若弧垫只顶着膝盖骨，扶稳下架再调。',
    bias: '伸膝前倾时腘绳肌在膝端拉长，若再从髋折下，跨髋部分也会拉长。回程先用臀大肌和腘绳肌一起伸髋，再由腘绳肌屈膝把身体拉回直立。',
    modifications:
      'Hammer Strength BW-GHF 能分开调水平距离和高度。先把距离调合身，记下档位。双手收在胸前试短行程，能随时停住再增加前倾幅度，每次只改一项。',
    safety:
      '上架前推拉脚板，确认调节销锁住。试压时脚跟会滑出滚筒，或一前倾就控制不住下坠，应扶把退下，先用腿弯举机练屈膝。',
    checks: ['脚板推拉无移位', '双踝都在滚筒之间', '弧垫不顶髌骨', '小幅前倾能主动拉回'],
    source:
      'https://www.lifefitness.com/en-us/catalog/strength-training/benches/hammer-strength-fixed-pad-glute-ham',
  },
  {
    id: 'roman',
    name: '罗马椅',
    en: '45° / Horizontal Roman Chair',
    category,
    line: '人体支撑',
    simple: '让大腿垫上沿停在腿根折痕下方，脚踝固定好，从髋部折下去，再抬到上身与腿成一直线。',
    mechanics:
      '以髋为轴俯身，上身重心离髋的水平距离越大，重力造成的屈髋力矩越大。45° 椅通常在途中经过躯干水平位，水平椅到顶端才接近这个位置，两者最费力的角度不同。',
    fit: '腿长时增大脚板到大腿垫的距离，腿短时缩小。脚掌踩稳、脚踝后方贴牢滚垫后，试着折髋。垫边若顶进腹部就再缩短一档，直到大腿有托、骨盆能转动。',
    bias: '髋折得更深，臀大肌与跨髋的腘绳肌通常更长，越过水平位后重力矩反而可能下降。保持腰背自然弧度，竖脊肌主要负责稳住躯干。',
    modifications:
      'Cybex Prestige 45° 款带可转动的大腿垫。先锁好高度，再让垫面顺着腿部贴合。上身较长者先把手放在髋旁，能停稳再改为双臂交叉抱胸。',
    safety:
      '检查腿垫锁销与踝托，确认低头时脸前有足够空间。抬到肩、髋、踝成线就停。若脚跟松脱或只能靠向后折腰起身，抓稳扶手结束本组。',
    checks: ['髋折痕露在垫外', '踝托固定双腿', '俯身时头部离地有余量', '回到身体直线就停'],
    source:
      'https://www.lifefitness.com/en-us/catalog/cybex/cybex-products/cybex-prestige-series-45%C2%BA-back-extension',
  },
  {
    id: 'reverse-hyper',
    name: '反向挺身机',
    en: 'Reverse Hyperextension Machine',
    category,
    line: '弧形杠杆',
    simple: '胸腹趴稳，握牢把手，等摆臂静止后再用臀部带动双腿向后抬，接近身体延长线就放回。',
    mechanics:
      '摆臂垂下时，片心靠近机轴正下方，片重对机轴的力矩较小。向后摆时水平距离增大，阻力矩随之增加。脚带的牵引角度和摆速还会影响髋部实际受力。',
    fit: '让髋折痕靠近垫边，胸腹有支撑。腿长先空载检查脚尖能否避开地面和底架，腿短确认原配踝带能贴牢、起动时不突然绷紧。两手够不到握把就换合身机型。',
    bias: '双腿下垂时髋屈曲，臀大肌较长，向后抬时逐渐缩短。躯干虽然有垫子承托，下背仍可能承受较大力矩。练到骨盆能保持贴垫的高度即可。',
    modifications:
      'Hammer Strength PL-GHRH 有两条独立摆臂和两根踝带。先检查两边带扣，不挂片试两臂能否同步起停。双腿同练时对称加片，不要自行捆住两臂。',
    safety:
      '清空机身下方和后方的摆动区域。回落到垂直附近主动减速，别让摆臂荡向腹下。若腰背开始猛甩就停组，等两臂完全静止再解带下机。',
    checks: ['摆臂下方与后方无人', '双侧踝带稳固', '空载时鞋尖不碰底架', '摆臂停稳再解带'],
    source:
      'https://www.lifefitness.com/en-us/catalog/strength-training/plate-loaded/glute-ham-reverse-hyper-combo',
  },
]

export default items

export const references: string[] = [
  'https://kb.cybexintl.com/Owners_Manuals/Strength/Hammer_Select_9510901.pdf',
  'https://pubmed.ncbi.nlm.nih.gov/39699974/',
  'https://doi.org/10.1249/MSS.0000000000002523',
  'https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0249307',
  'https://www.frontiersin.org/journals/physiology/articles/10.3389/fphys.2023.1272106/full',
  'https://doi.org/10.1519/JSC.0000000000003146',
]
