import { categories, type Equipment } from '@/types'

const category = categories[2]

const items: Equipment[] = [
  {
    id: 'pendulum',
    name: '钟摆深蹲',
    en: 'Pendulum Squat',
    category,
    line: '弧形杠杆',
    simple: '先设好下方安全挡，肩背贴住垫子，跟着摆臂画弧下蹲，双脚踩实再推起来。',
    mechanics:
      '肩架挂在长摆臂上。挂片中心到转轴的水平距离越大，重力对轴的力矩越大。配平块和连杆也会改变阻力。Hammer Strength 的 Pendulum-X 设计成下段较轻、上段较重，换机后要重新试。',
    fit: '大腿长、蹲下时髋前挤得紧，可从踏板中部略加宽站距，膝盖顺脚尖分开。腿短可选较低回挂位，试到脚跟不用抬起就能顶开挂钩。',
    bias: '膝盖能随摆臂平顺前移时，股四头肌可在较深屈膝处发力。起身时髋也随靠垫展开，臀大肌参与伸髋。肩垫最重的位置未必是膝最吃力的位置。',
    modifications:
      '脚跟刚要浮起时，先回挂，再试原机踏板的抬跟档。空载复查深度，必要时调高下限。只向标明的训练杆加片，保留原有配平设置。',
    safety:
      'Pendulum-X 的中央安全挡管蹲深，左侧锁柄管回挂。伸腿托住摆臂后向前下方拉开锁柄，结束时抬高摆臂、向上推回锁柄，缓慢落稳再离开。其他机型按机身图示操作。',
    checks: ['摆臂前后无人', '中央限位销已入孔', '肩背随弧线移动，脚跟不浮', '空载能解锁并回挂'],
    source: 'https://www.lifefitness.com/en-us/catalog/strength-training/plate-loaded/pendulum-x-squat',
  },
  {
    id: 'hack',
    name: '哈克深蹲',
    en: 'Linear Hack Squat',
    category,
    line: '直线导轨',
    simple: '把双肩送到垫下，背和臀部靠稳，沿斜轨慢慢滑下，在脚跟离板前推回去。',
    mechanics:
      '踏板固定，人和肩背垫一起沿直轨移动。匀速时，滑架与挂片沿轨道向下的重力分量基本恒定。屈膝时，踏板反力线到膝的距离会变，伸膝所需的力矩也会变。',
    fit: '大腿长、滑到下段脚跟就抬起，先把双脚沿板面上移一点。腿短可试较低的起挂档，确保上背贴垫时能靠伸腿出架，双肩不用耸起。',
    bias: '靠背固定躯干方向，容易重复相同的屈膝幅度。若略低的脚位让膝多弯一些、足底仍踩实，可用来侧重股四头肌。臀部一离垫就缩短行程。',
    modifications:
      'Hammer Strength PL-HSQ2 可分别调踏板倾角和中央行程挡。先锁好踏板，再用空滑架找下限。踝部活动受限可试抬跟档，脚下避免另垫杠铃片。',
    safety:
      '用 PL-HSQ2 时，先伸腿托住滑架，再将左右手柄向内收。收组时抬高滑架、两柄向外推回，轻放到挂架上。下滑途中主动减速，避免撞挡反弹。空架已难托稳就改用轻配重腿推。',
    checks: ['踏板倾角锁定', '中央安全挡位置合适', '脚跟与臀部全程贴稳', '左右手柄都能复位'],
    source: 'https://www.lifefitness.com/en-us/catalog/strength-training/plate-loaded/hack-squat',
  },
  {
    id: 'leg-press',
    name: '45度倒蹬',
    en: '45-Degree Linear Leg Press',
    category,
    line: '直线导轨',
    simple: '臀部坐到靠背深处，整脚踩板。慢慢收回滑车，在尾骨开始卷起前把踏板蹬远。',
    mechanics:
      '常见款座椅固定，踏板和挂片随滑车移动。若导轨与地面成 45°，忽略摩擦和配平，匀速时沿轨要克服滑车与挂片总重力的约 71%。这个比例不能换算成膝关节受力或深蹲重量。',
    fit: '大腿长、膝盖容易挤胸时，若靠背可调，试着放倒一档再收腿。腿短可选较近的起挂位，检查臀部贴垫、脚掌踩实时能否蹬过挂点。',
    bias: '回收时屈膝和屈髋都在增加，推回时股四头肌和臀大肌协作。脚放高些有时更容易踩稳，可先看髋膝实际弯了多少，别只凭脚位判断练到哪里。',
    modifications:
      '在 Hammer Strength HSLLP 上，两个挂位方便选择起点，行程挡另管回收下限。换靠背角度后重试两项设置，再在活动挂片杆两侧等量加片。',
    safety:
      '先确认下限能在大腿挤压躯干前接住滑车。双腿托稳再开锁，双手留在把手上。结束时按图示复位锁柄，缓慢让挂架承重，滑车停稳才移脚。悬空时禁止装卸片。',
    checks: ['靠背锁紧，臀部坐实', '空车试过起挂和下限', '回收时骨盆留在垫上', '蹬出时膝盖不猛顶'],
    source:
      'https://www.lifefitness.com/en-us/catalog/strength-training/plate-loaded/plate-loaded-linear-leg-press',
  },
  {
    id: 'belt-squat',
    name: '腰带深蹲',
    en: 'Belt Squat Machine',
    category,
    line: '滑轮牵引',
    simple: '把专用负重带系在髋部，两脚分站在出绳口两侧，轻扶把手，靠双腿蹲下再站起。',
    mechanics:
      'Rogue Rhino 用脚下的钢索牵引骨盆，出绳口对准两脚中部时，拉力接近竖直。杠杆款的连接点会走弧线，站位、挂孔和转轴位置都会影响牵引方向和阻力。',
    fit: '腿长者若需要蹲很低才能扣带，可升高原配挂座或选稍长的连接档。腿短者若站直仍提不起滑车，可缩短连接。试到站起能解锁，蹲底时钢索仍有张力。',
    bias: '重量经髋带传入骨盆，省去上背托杠。等长深蹲实验中，与杠铃背蹲相比，腰带深蹲的下背力矩较小，伸膝需求仍高。适合上背先疲劳、还想继续练腿时使用。',
    modifications:
      '先调原配带环，让带面平贴髋部，避开腹股沟。再调扶手到肘略弯、肩放松的位置。若牵引总把人拉向前，回挂后把双脚向出绳口移近。',
    safety:
      '用 Rhino 时，先站起让滑车离开挂钩，再将手柄拉向自己。结束时站稳，把手柄推回立柱方向，让滑车落回挂钩。确认带子卸力后再解扣。杠杆机的锁柄方向可能不同，按图示操作。',
    checks: ['带面和缝线完整', '连接扣完全闭合', '钢索居中，不蹭腿', '滑车落座后再解带'],
    source: 'https://www.roguefitness.com/monster-rhino-belt-squat-stand-alone-mg-black',
  },
  {
    id: 'smith',
    name: '史密斯机',
    en: 'Smith Machine',
    category,
    line: '直线导轨',
    simple: '先从侧面看清导轨朝哪边斜，按机身图示站好，设好两侧安全挡，再用空杆试蹲和转钩。',
    mechanics:
      '竖轨让杠只上下移动。以 Life Fitness SSM 为例，导轨偏离竖直方向 7°，杠每下降 50 厘米，水平位置就改变约 6 厘米。人一转身，杠相对身体的前后移动方向也会反过来。配平装置还会改变空杆阻力。',
    fit: '用上背托杠，先让脚中部接近起始杠位正下方。大腿长、到底时脚跟浮起，可把脚略往前挪。腿短者若脚尖发飘、身体靠杠后仰，就把脚收回一点。再试蹲检查足底是否踩稳。',
    bias: '导轨能承受横向推力。相近蹲深下，躯干较直、膝能前移时通常更侧重伸膝。双脚前移并增加髋部后坐，髋和下背可能要承担更大的力矩。斜轨朝向也会影响这种分配。',
    modifications:
      '换成卧推时，把训练凳摆在两轨中间，重设保护高度。前后微调凳位，用空杆核对下端落点和上端肩腕位置。每次调凳后都要复查安全挡能否让杠避开颈部。',
    safety:
      '旋转挂钩负责停杠，另把两侧安全挡锁在正常最低杠位稍下方。空杆试过保护能接住杠、自己能退出再加片。按标牌朝向使用，回挂后确认两钩都扣稳才松手。',
    checks: ['确认斜轨方向和规定朝向', '两侧安全挡同高锁牢', '空杆全程不卡钩', '能转回并挂稳两侧'],
    source: 'https://www.lifefitness.com/en-us/catalog/strength-training/benches/life-fitness-smith-machine',
  },
  {
    id: 'rack',
    name: '深蹲架与保护杠',
    en: 'Squat Rack and Safeties',
    category,
    line: '重力垂直',
    simple: '把两边杠托调到屈膝少许就能钻到杠下的高度，再用空杆试蹲，让保护杠略低于蹲底时的杠铃。',
    mechanics:
      'J 形杠托支撑起始和结束时的杠铃，保护杠在更低处接杠。出架后杠铃重力竖直向下，前后位置由人控制。杠与关节的水平距离越大，杠重对该关节产生的力矩越大。',
    fit: '大腿长、自然前倾较多，要看蹲底时杠铃是否仍在保护臂覆盖范围内。腿短先降低杠托，脚跟贴地就能出杠。换鞋、改前蹲或换背杠位置后重新试高。',
    bias: '深蹲架允许自选杠路。躯干前倾较多、小腿接近竖直时，髋伸肌承担的相对力矩通常更大。躯干较直、膝向前移动更多时，伸膝需求相对增加。',
    modifications:
      '只用与架体孔径、跨度和额定负荷匹配的原厂保护件。换成保护带要考虑受力下垂，用空杆检查实际接杠高度。记下杠托和保护件各自的孔号。',
    safety:
      '正常蹲到底时，空杆应刚好不碰保护杠。再试着把空杆轻放到两侧保护杠上，确认能退出。用半架时别退到保护臂外。回架时向前让杠两端都碰到杠托背板，再屈膝放稳。',
    checks: ['架体稳固，训练区无杂物', '杠托同高，保护件全锁定', '空杆试过接杠和退出', '左右杠片用卡扣固定'],
    source: 'https://www.roguefitness.com/theindex/gear-how-tos/how-to-use-a-rogue-rack-safely-effectively',
  },
  {
    id: 'horizontal-press',
    name: '水平腿推',
    en: 'Horizontal Seated Leg Press',
    category,
    line: '直线导轨',
    simple: '调好座椅，让双脚都能平踩踏板。慢慢蹬开，再控制座椅滑回起点。',
    mechanics:
      'Precor Resolute RSL0602 的踏板固定，座椅沿轨道后移，配重片随之升高。不同机型也可能由踏板移动。滑轮倍率及部分机型的凸轮或连杆会改变脚下阻力，配重读数难以跨机比较。',
    fit: '腿长者坐下就被膝盖顶住腹部，先把座椅调远一档。腿短者若要把臀部往前挪才能踩实，就把座椅调近。选好后轻推一次，确认座椅调节销已入孔。',
    bias: '座椅离踏板越近，通常起始屈膝也越多。可在骨盆贴稳的范围内逐档试，给股四头肌留出伸膝行程。若回程只剩髋部卷起，就把座椅退回一档。',
    modifications:
      '两档配重相差太大时，优先用本机自带的微增重开关。没有小档可先在相同座距下多做一次，避免把杠铃片挂到配重插销上。',
    safety:
      '让配重完全落稳后再换插销或改座距。握住座旁把手，手指避开座椅滑轨。回程若有钢索松脱感、座距突然变化或配重卡住，停用并请场馆人员检查。',
    checks: ['座距调节销入孔', '重量插销插到底', '臀部贴垫，双脚受力均匀', '回程配重不撞击'],
    source: 'https://www.precor.com/en-US/products/RSL0602',
  },
  {
    id: 'v-squat',
    name: 'V型深蹲',
    en: 'Plate-Loaded V-Squat',
    category,
    line: '弧形杠杆',
    simple: '先用背靠垫的站法，双肩顶稳肩垫，握住上方把手，跟着杠杆的弧线屈膝屈髋再站起。',
    mechanics:
      '肩架随杠杆绕机架上的固定轴转动。与从高处悬下的钟摆臂相比，支点和肩垫的相对位置不同，肩背前后移动的幅度也会变。挂片离转轴的水平距离决定它对轴产生的力矩。',
    fit: '大腿长、到底时臀部被挤离靠垫，可沿踏板把脚稍向前放，试浅一些。腿短者先检查整脚踩住时双肩能否顶起空臂并越过锁位。够不到就换起点可调的器械。',
    bias: '背靠垫时，若脚稍靠前、下蹲时髋弯得更多，起身就要用臀肌伸髋。脚稍收回后若膝能多弯一些，股四头肌的伸膝行程随之增加。按实际关节动作选脚位。',
    modifications:
      '传统 V 型机按标牌单向使用。Hammer Strength PL-RVSQ 专门支持反向站姿，换向前先回挂、卸片，按图把踏板调到最低档，再空载检查头部空间和锁柄位置。',
    safety:
      '先用肩膀顶起活动臂再移开挡杆。收组时顶过挂位，把挡杆复位，缓慢落稳后离开。空载试蹲时若肩垫向颈侧滑、脚底打滑或手够不到锁柄，先解决这些问题再加片。',
    checks: ['确认机型允许的站向', '活动挂片杆左右等重', '肩垫避开颈侧', '双脚踩稳时能操作挡杆'],
    source: 'https://www.lifefitness.com/en-us/catalog/strength-training/plate-loaded/reverse-v-squat',
  },
]

export default items

export const references: string[] = [
  'https://support.lifefitness.com/hc/en-us/articles/360036926694-Hammer-Strength-Plate-Loaded-Owner-s-Manual',
  'https://support.lifefitness.com/hc/en-us/articles/44439937512343-Cybex-Hammer-Strength-Life-Fitness-Locking-Hook-Engagement',
  'https://pubmed.ncbi.nlm.nih.gov/23343708/',
  'https://pubmed.ncbi.nlm.nih.gov/37001335/',
  'https://pubmed.ncbi.nlm.nih.gov/30273281/',
  'https://pubmed.ncbi.nlm.nih.gov/11528346/',
]
