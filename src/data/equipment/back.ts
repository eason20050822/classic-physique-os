import { categories, type Equipment } from '@/types'

const category = categories[1]

const items: Equipment[] = [
  {
    id: 'lat-pulley',
    name: '高位下拉',
    en: 'Cable Lat Pulldown',
    category,
    line: '滑轮牵引',
    simple: '让压垫轻贴大腿，双肘向下走，把长杆从脸前拉向上胸，再慢慢送回头顶。',
    mechanics:
      '钢索朝上方滑轮牵引长杆，滑轮倍率影响手上分到的阻力。即使配重匀速上升，握距和躯干倾角也会改变肩要克服的力矩。',
    fit: '长臂者若肘还弯着配重就落底，可调低座椅或换连接段较短的原配握把。短臂者可先站稳握杆再坐下。重新调腿垫，确保双脚踩实、膝盖能自由弯曲。',
    bias: '双肘向肋旁落，背阔肌和大圆肌共同出力。几种正握宽度下，背阔肌全程平均肌电相近，优先选能顺畅伸臂和收肘的握距。',
    modifications:
      '先握长杆两侧对称的折角。手腕向外折就往里移两指，可换把的机型也可试掌心相对的平行把。换完先试拉，给下巴留出空间。',
    safety:
      '发现钢索破皮露丝、扣门合不上或拉动时卡顿就停用。收组时握牢长杆随它起身，等配重落稳再松手，避免长杆回弹。',
    checks: ['压垫落在大腿上，避开髌骨', '插销到底，连接扣闭合', '杆能从脸前通过', '伸臂时钢索仍有张力'],
    source:
      'https://www.lifefitness.com/en-us/catalog/strength-training/selectorized/hammer-strength-select-lat-pulldown',
  },
  {
    id: 'hammer-lat',
    name: '挂片式高位下拉',
    en: 'Hammer Strength Plate Loaded Iso-Lateral Front Lat Pulldown',
    category,
    line: '弧形杠杆',
    simple: '先空载反握两侧手柄，压稳大腿，让两肘沿各自的弧线从前上方落到身旁。',
    mechanics:
      '以 Hammer Strength IL-PD 为例，两臂独立转动。挂片随力臂升起时，片心到转轴的水平距离会变，重力矩也跟着变。空臂已有阻力，换机要重新试重。',
    fit: '长臂者在最高处仍明显屈肘，可降座一档。短臂者若要抬臀才能反握，可升座一档。每次调座后重设大腿压垫，试到能稳坐接把和还把。',
    bias: '这款反握下拉让上臂从身前向下靠近躯干，背阔肌参与肩伸展，肱二头肌协助屈肘。可看左右肘能否同时到达肋旁。',
    modifications:
      '两边在活动挂片杆上对称加小片，记录每侧重量。固定反握让前臂拧得难受，可换平行把绳索下拉，保留肘在身前下行的路线。',
    safety:
      '双臂都回到支撑位再装卸片。若回程把臀部带离座面，先减片复查压垫。肘前刺痛就结束，避免用手腕卷把硬拉。',
    checks: ['确认活动挂片杆与储片杆', '座椅和腿垫都锁好', '双腕顺着前臂', '两臂都能慢放回架'],
    source:
      'https://www.lifefitness.com/en-us/catalog/strength-training/plate-loaded/plate-loaded-iso-lateral-front-lat-pulldown',
  },
  {
    id: 'pullover',
    name: '器械上拉',
    en: 'Hammer Strength Plate Loaded Pullover',
    category,
    line: '弧形杠杆',
    simple: '靠稳背垫，扣好固定带，用靠近肘部的上臂推着臂垫，从头侧画弧压向腰侧。',
    mechanics:
      'Hammer Strength PL-PO 用皮带传递挂片阻力，臂垫绕轴转动。其他机型还可能用凸轮或连杆改变传动比，轻载试一遍才能判断哪段最费力。',
    fit: '按机身标记让肩靠近指定转轴。上臂长时先试空载，确认下压时肘部不会撞到机架。上臂短时若只有肘尖碰垫，可微调座高，仍托不住上臂就换机。',
    bias: '臂垫直接承重，手指和屈肘肌先累时仍能练肩伸展。背阔肌、大圆肌参与下压，胸大肌也能在上臂高举时协助。',
    modifications:
      '先调原配腰带，让骨盆贴座且能自然呼吸。这款用臂垫发力，无需抓紧横杆。遇到带起始角调节的机型，先选不用挺腰就能接垫的档位。',
    safety: '回程到下肋将要翘起或肩前出现挤压感前就换向。臂垫完全回到支撑位再解带，手指远离皮带与转轴间隙。',
    checks: ['肩与机身标记大致对齐', '两侧上臂都压在垫面', '固定带扣紧且呼吸顺畅', '回送时臀部贴座'],
    source: 'https://www.lifefitness.com/en-us/catalog/strength-training/plate-loaded/plate-loaded-pullover',
  },
  {
    id: 'pullup',
    name: '单杠',
    en: 'Pull-Up Bar',
    category,
    line: '人体支撑',
    simple: '从固定踏台握牢横杠，双脚离台停稳后把肘拉向肋旁，慢慢下降，踩稳再松手。',
    mechanics:
      '双手固定，身体在杠下升降。静止悬垂或匀速升降时，双手合计承担的竖直力接近体重，向上加速时更大。握距和身体离杠的距离都会影响肩肘力矩。',
    fit: '长臂或长腿者先试悬垂，脚会擦地就选高杠或稍屈膝。短臂者从较低横杠或原配踏台起步，确认不用跳起抓杠，下降时还能稳稳踩回。',
    bias: '正握引体由背阔肌、大圆肌和屈肘肌协作。反握时肘更容易从身前下拉。若只做悬垂，重点转向握力耐力和肩带控制。',
    modifications:
      '多握位架可先试肩宽的对握柄，检查手腕能否顺直。单次下降也控制不住时，转到辅助引体机逐档调助力。',
    safety:
      '只握标明可做引体的固定横杠，先在脚有支撑时试拉。握面湿滑、杆体松动就停用。手指开始滑开前踩回踏台，别靠甩腿补次数。',
    checks: ['横杠固定且承重符合标示', '上方有过杠空间', '拇指绕杠，掌心干爽', '脚下有安全落点'],
    source: 'https://www.roguefitness.com/xm-43m-monster-multi-grip-crossmember',
  },
  {
    id: 'assisted',
    name: '辅助引体与双杠机',
    en: 'Hammer Strength Select Assist Dip Chin',
    category,
    line: '滑轮牵引',
    simple: '助力数字越大越省力。先站上固定踏板，握牢对应把手，再把两膝依次放上托垫，慢慢压下。',
    mechanics:
      '配重经钢索和滑轮向上托住膝垫，双手只需承担余下的负荷。传动比和摩擦会影响实际助力，比较进步时尽量用同一台机、同一握位。',
    fit: '长臂者试下放，膝垫先碰下限就提前换向。短臂者选能从固定踏板握牢的上把。长腿者留意脚尖与台阶间隙，双膝都应落在垫面内。',
    bias: '握上把做引体，练背阔肌和屈肘肌。握下把做双杠臂屈伸，胸大肌、肱三头肌和三角肌前束参与推起。两种动作分开选助力。',
    modifications:
      'HS-ADC 可在上机前转动下把调宽窄，选腕部能稳在肘下的位置。引体能慢放且托垫不弹跳后，下次试着减少一档助力。',
    safety:
      '离机时握稳把手，先让一脚承重，另一膝控制托垫缓慢回升，按机身图示撤离。双膝突然离垫会让托垫上弹。下机等配重落稳后才换插销。',
    checks: ['分清助力档与训练重量', '折叠膝垫锁在助力位', '握把定位，踏板防滑', '膝垫下方留空'],
    source:
      'https://www.lifefitness.com/en-us/catalog/strength-training/selectorized/hammer-strength-select-assist-dip-chin',
  },
  {
    id: 't-row',
    name: '胸托T杠',
    en: 'Hammer Strength Plate-Loaded Iso-Lateral T-Bar Row',
    category,
    line: '弧形杠杆',
    simple: '双脚踩稳，把胸口靠在斜垫上，双肘向斜后方拉，放回时让肩胛自然分开。',
    mechanics:
      'Hammer Strength IL-TBR 有胸托，两侧力臂独立，每侧有前后两个训练挂片位。同一块片挂在后杆时更靠近轴，转动惯量较小，起拉更容易。传统单杆款两手共用一根杠杆。',
    fit: '胸垫上沿留在锁骨下方。长臂者若放到底还屈着肘，调胸托让肩离握把远些。短臂者选较近的把位，试到胸口能贴垫、颈部能放松。',
    bias: '胸托分担维持俯身姿势的负荷。用稍宽的握位让肘斜向外走，便于练肩胛之间的上背。换窄把、肘靠近肋侧，可增加肩伸展的比重。',
    modifications:
      '只有机身明确标出前后训练杆时才切换挂片位置。两侧选相同的杆位，记下前杆或后杆和每侧片重。换位置后先用轻片试拉。',
    safety:
      '空载先认清回架点，带挂钩的机型要确认挂牢再放手。胸垫顶喉、压得喘不过气或拉起时必须蹬腿离垫，就停下重调。',
    checks: ['胸托定位销完全咬合', '胸垫上方两肩能活动', '握把与片都能避开膝盖', '两侧均能平稳回架'],
    source: 'https://www.lifefitness.com/en-us/catalog/strength-training/plate-loaded/iso-lateral-t-bar-row',
  },
  {
    id: 'low-row',
    name: '低位挂片划船',
    en: 'Hammer Strength Plate-Loaded Iso-Lateral Low Row',
    category,
    line: '弧形杠杆',
    simple: '胸口贴垫，一手握固定把，另一手从前下方拉向下肋，让肘沿身体侧面往后走。',
    mechanics:
      'IL-LR 的手柄由低处向后上方划弧。挂片离转轴的水平距离决定挂片产生的重力矩，握点相对转轴的位置又影响手上需要的力。不同机型的片重难以直接换算。',
    fit: '先调座高，让手柄拉回时靠近下肋。胸垫若能前后调，长臂者把胸垫移离握把，给伸臂留空间。短臂者向握把移近，避免扭身探肩取把。',
    bias: '肘贴近肋侧向后走，背阔肌参与肩伸展，菱形肌和中斜方肌帮助肩胛后缩。低位指手柄的起点，不能据此判断哪一段背阔肌会长得更多。',
    modifications:
      '这款有正握手柄和单臂训练用的固定支撑把。用空闲手扶稳，先练较难控制的一侧，换边时让两侧的片重、胸垫位置和终点一致。',
    safety:
      '上臂到躯干旁、肩头还没向前卷时停。若一拉就转胸离垫，先卸片。换手前将工作臂放稳，空闲手别抓另一侧能转动的力臂。',
    checks: ['胸骨对准垫面中线', '手柄弧线避开大腿', '支撑手握的是固定把', '回程不需转腰够远'],
    source:
      'https://www.lifefitness.com/en-us/catalog/strength-training/plate-loaded/plate-loaded-iso-lateral-low-row',
  },
  {
    id: 'high-row',
    name: '高位划船',
    en: 'Hammer Strength Plate Loaded Iso-Lateral High Row',
    category,
    line: '弧形杠杆',
    simple: '坐稳压好大腿，正握前上方的手柄，肘稍向外打开，沿斜线向后下方拉到胸侧。',
    mechanics:
      'IL-HR 的两侧杠杆独立转动，手柄从高处向后下方划弧。挂片升起时重力臂也在变。插片式高位划船若有连杆或凸轮，最吃力的角度可能不同。',
    fit: '长臂者可略降座高，让起点双臂能向斜上方伸长。短臂者可升座，直到不用挺腰就能接把。调整压垫贴住大腿，试拉时坐骨保持贴座。',
    bias: '从高处往后拉，比直向下拉多了肩胛后缩的要求，中斜方肌、菱形肌和后束参与较多。上臂同时向下靠近躯干，背阔肌也出力。',
    modifications:
      '这款用固定正握柄。单侧训练时，先锁好大腿压垫，再用另一手扶住垫上的专用把手。其他机型先核对图示，调节拉销不能当扶手。',
    safety:
      '回程允许肩胛随上臂上转。若抬臂到高处挤肩，先减片并试调高座椅，仍不舒服就换水平划船。避免仰身抢拉或让力臂撞回限位。',
    checks: ['腿垫已锁定且没有压膝', '脚掌能稳定支撑', '起拉时下肋不翘', '左右手柄能同步回送'],
    source:
      'https://www.lifefitness.com/en-us/catalog/strength-training/plate-loaded/plate-loaded-iso-lateral-high-row',
  },
  {
    id: 'cable-row',
    name: '坐姿绳索划船',
    en: 'Seated Cable Row',
    category,
    line: '滑轮牵引',
    simple: '双脚蹬稳脚踏，膝盖留一点弯，坐直把握把拉向躯干，再送远双手，腰背保持原位。',
    mechanics:
      '钢索朝前方出绳口牵引。拉向下腹或下胸会改变索线与肩的距离，肩要克服的力矩也随之变化。即便钢索一直绷紧，背部各肌肉分担的力仍会改变。',
    fit: '长臂者伸手时若配重过早落底，可沿长凳往后坐，保留屈膝余量。短臂者稍向前坐，试到只需从髋部略微前倾就能取把。腿长者再检查钢索能否从两膝之间顺畅通过。',
    bias: '窄把沿肋侧拉向上腹，适合偏重背阔肌。宽握、肘向外拉到下胸，可侧重斜方肌。小样本肌电研究支持这种分工，长期增肌幅度还取决于训练安排。',
    modifications:
      '用窄平行把时先检查手腕有没有被挤弯，必要时换稍宽的原配把。改用长杆先减一档，试到肘、腕能顺着同一路线向后走。',
    safety:
      '脚踏打滑或钢索蹭腿时先放回配重再调整。取还把手可屈髋前移，负重划船时若每次都要甩腰才能拉近，就减重或换胸托款。',
    checks: ['双脚都踩稳脚踏', '扣门锁闭，钢索无磨损', '伸手时配重仍离底', '收肘时不用后仰'],
    source:
      'https://www.lifefitness.com/en-us/catalog/strength-training/selectorized/axiom-series-lat-pulldown-low-row',
  },
  {
    id: 'rear-deck',
    name: '反向飞鸟机',
    en: 'Rear Deltoid Fly Machine',
    category,
    line: '凸轮传动',
    simple: '把两侧机臂都调到反向飞鸟档，面朝胸垫坐稳，肘保持微弯，让两条上臂向外展开。',
    mechanics:
      '以 Life Fitness Axiom OP-FLY 为例，左右独立的可变半径凸轮随开臂转动，改变配重对转轴的力矩。其他机型的凸轮轮廓、连杆和握点不同，末段未必最重。',
    fit: '调座高让上臂接近水平。长臂者略屈肘，检查展开时手腕能否顺直。短臂者选反向档中能贴胸够到的握位，若必须离垫探身，改用双滑轮。',
    bias: '上臂水平展开主要练三角肌后束，上背协助控制肩胛。若肘一直向后弯、手柄靠向胸口，动作就逐渐变成划船。',
    modifications:
      '依照图示选反向握位。若横竖把都可用，可试掌心相对的竖把。一项对照中，这种握法的后束平均肌电较高，实际选把还要看肩腕是否舒适。',
    safety:
      '配重落稳后再逐侧调起始角，确认两根销都入孔。开到上臂接近躯干平面即可，肩前受挤就缩小幅度。回程控制两臂合拢，手指避开转轴。',
    checks: ['左右都在同一反向档', '胸贴垫，脚踩稳', '肩放松时上臂接近水平', '开合时肘角基本不变'],
    source:
      'https://www.lifefitness.com/en-us/catalog/strength-training/selectorized/axiom-series-pectoral-fly-rear-deltoid',
  },
]

export default items

export const references: string[] = [
  'https://support.lifefitness.com/hc/en-us/articles/30288253394327-Hammer-Strength-Hammer-Select-Owner-s-Manual',
  'https://support.lifefitness.com/hc/en-us/articles/360036926694-Hammer-Strength-Plate-Loaded-Owner-s-Manual',
  'https://pubmed.ncbi.nlm.nih.gov/24662157/',
  'https://pubmed.ncbi.nlm.nih.gov/42950064/',
  'https://pubmed.ncbi.nlm.nih.gov/43081124/',
  'https://pubmed.ncbi.nlm.nih.gov/23302754/',
]
