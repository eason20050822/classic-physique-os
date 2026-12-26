# FORMA 工作包与文件所有权

根目录 classic-form。主控独有 src/types、src/lib、src/state、src/ui、src/styles、src/App.tsx、src/main.tsx、入口聚合文件、设置与首次建档、发布流水线和联调。各子任务交回后主控才接管相应文件。最多 3 个子任务同时执行。项目阶段验收见 CHECKPOINTS.md。

## W1

架构复核单独写 audits/01/contract.md。主控先实现数据契约和设计体系。

## W2（36 个独立所有者）

- X1 `src/data/exercises/press.ts` 编号 press-01 至 press-11 依次为 上斜哑铃卧推、上斜杠铃卧推、上斜史密斯推胸、挂片式上斜推胸、平板杠铃卧推、平板哑铃卧推、水平汇聚推胸、下斜杠铃卧推、前倾双杠臂屈伸、俯卧撑、单臂绳索水平推胸
- X2 `src/data/exercises/fly.ts` 编号 fly-01 至 fly-11 依次为 蝴蝶机夹胸、平板哑铃飞鸟、上斜哑铃飞鸟、低位绳索向上夹胸、高位绳索向下夹胸、站姿绳索水平夹胸、仰卧绳索飞鸟、单臂绳索过中线夹胸、上斜绳索飞鸟、哑铃挤压卧推、脚抬高俯卧撑
- X3 `src/data/exercises/lat.ts` 编号 lat-01 至 lat-11 依次为 正握高位下拉、中立握高位下拉、半跪单臂下拉、正握引体向上、反握引体向上、辅助中立握引体、直臂绳索下压、器械上拉、哑铃仰卧上拉、挂片式高位下拉、单臂跪姿斜向拉背
- X4 `src/data/exercises/row.ts` 编号 row-01 至 row-11 依次为 胸托T杠划船、杠铃俯身划船、坐姿窄握绳索划船、俯身单臂哑铃划船、挂片式单臂低位划船、器械高位划船、宽握坐姿划船、上斜凳胸托哑铃划船、地雷管单臂梅多斯划船、反向自重划船、直臂肩胛后缩划船
- X5 `src/data/exercises/dpress.ts` 编号 dpress-01 至 dpress-13 依次为 坐姿哑铃推肩、坐姿器械推肩、史密斯推肩、站姿杠铃推举、半跪地雷管推举、阿诺德推举、绳索前平举、交替哑铃前平举、杠铃前平举、哑铃耸肩、胸托俯卧Y举、杠铃耸肩、低位绳索耸肩
- X6 `src/data/exercises/draise.ts` 编号 draise-01 至 draise-11 依次为 哑铃侧平举、单臂绳索侧平举、器械侧平举、侧卧哑铃侧平举、倾身单臂侧平举、腕带交叉绳索侧平举、反向蝴蝶机飞鸟、俯身哑铃反向飞鸟、高位绳索反向飞鸟、绳索面拉、胸托后束划船
- X7 `src/data/exercises/curl.ts` 编号 curl-01 至 curl-11 依次为 上斜哑铃弯举、杠铃弯举、曲杆牧师凳弯举、贝叶斯绳索弯举、交替旋后哑铃弯举、哑铃锤式弯举、绳索锤式弯举、高位双臂绳索弯举、蜘蛛弯举、器械托臂弯举、坐姿集中弯举
- X8 `src/data/exercises/triceps.ts` 编号 triceps-01 至 triceps-11 依次为 绳索下压、头上绳索臂屈伸、直杆下压、单臂交叉下压、仰卧曲杆臂屈伸、窄握杠铃卧推、坐姿哑铃过顶臂屈伸、单臂反握下压、绳索俯身臂屈伸、器械坐姿臂屈伸、窄距俯卧撑
- X9 `src/data/exercises/grip.ts` 编号 grip-01 至 grip-15 依次为 曲杆反握弯举、坐姿哑铃腕弯举、坐姿反向腕弯举、背后杠铃腕弯举、绳索腕伸展、农夫行走、杠铃片捏握、单杠悬垂、哑铃前臂旋前、哑铃前臂旋后、弹力带指伸展、徒手对抗前臂旋前、徒手对抗前臂旋后、弹力带前臂旋前、弹力带前臂旋后
- X10 `src/data/exercises/quad.ts` 编号 quad-01 至 quad-13 依次为 哈克深蹲、钟摆深蹲、45度倒蹬、器械腿屈伸、高杠深蹲、杠铃前蹲、史密斯深蹲、保加利亚分腿蹲、高脚杯深蹲、反向北欧挺身、腰带深蹲、坐姿水平腿推、背垫式V型深蹲
- X11 `src/data/exercises/ham.ts` 编号 ham-01 至 ham-11 依次为 坐姿腿弯举、俯卧腿弯举、站姿单腿弯举、北欧腿弯举、杠铃罗马尼亚硬拉、哑铃罗马尼亚硬拉、史密斯罗马尼亚硬拉、单腿罗马尼亚硬拉、脚踝带绳索腿弯举、滑盘腿弯举、臀腿挺身GHR
- X12 `src/data/exercises/glute.ts` 编号 glute-01 至 glute-11 依次为 杠铃臀推、器械臀推、地板臀桥、单腿臀推、绳索后踢腿、绳索胯下拉、反向箭步蹲、高台登阶、长步行走箭步蹲、臀主导45度挺身、史密斯反向箭步蹲
- X13 `src/data/exercises/hip.ts` 编号 hip-01 至 hip-11 依次为 坐姿髋外展、坐姿髋内收、绳索髋外展、绳索髋内收、侧卧髋外展、侧卧髋内收、弹力带侧向走、弹力带蚌式开合、哥本哈根侧桥、侧向弓步蹲、宽站距高脚杯深蹲
- X14 `src/data/exercises/calf.ts` 编号 calf-01 至 calf-12 依次为 站姿器械提踵、坐姿器械提踵、倒蹬机提踵、史密斯站姿提踵、台阶单腿提踵、哈克机提踵、俯身驴式提踵、哑铃坐姿提踵、靠墙胫骨前肌抬脚、弹力带踝背屈、屈膝单腿提踵、坐姿绳索踝背屈
- X15 `src/data/exercises/core.ts` 编号 core-01 至 core-11 依次为 跪姿绳索卷腹、器械卷腹、悬垂屈膝举腿、仰卧反向卷腹、健腹轮跪姿前滚、死虫式、平板支撑、绳索抗旋推、仰卧真空腹、四点跪姿真空腹、站姿真空腹
- X16 `src/data/exercises/spine.ts` 编号 spine-01 至 spine-11 依次为 45度背伸、水平罗马椅背伸、传统硬拉、六角杠硬拉、相扑硬拉、架上硬拉、杠铃早安式、反向挺身、鸟狗式、单侧提箱行走、侧桥

- M1 `src/data/equipment/chest.ts` 对应类别索引 0。hammer-incline 挂片式上斜推胸、press-machine 汇聚水平推胸、pec-deck 蝴蝶机、chest-dip 双杠架、decline-bench 下斜卧推凳、shoulder-machine 推肩机、lateral-machine 侧平举机、triceps-machine 坐姿臂屈伸机
- M2 `src/data/equipment/back.ts` 对应类别索引 1。lat-pulley 高位下拉、hammer-lat 挂片式高位下拉、pullover 器械上拉、pullup 单杠、assisted 辅助引体与双杠机、t-row 胸托T杠、low-row 低位挂片划船、high-row 高位划船、cable-row 坐姿绳索划船、rear-deck 反向飞鸟机
- M3 `src/data/equipment/squat.ts` 对应类别索引 2。pendulum 钟摆深蹲、hack 哈克深蹲、leg-press 45度倒蹬、belt-squat 腰带深蹲、smith 史密斯机、rack 深蹲架与保护杠、horizontal-press 水平腿推、v-squat V型深蹲
- M4 `src/data/equipment/legs.ts` 对应类别索引 3。leg-extension 腿屈伸、seated-curl 坐姿腿弯举、lying-curl 俯卧腿弯举、standing-curl 站姿腿弯举、hip-thrust 臀推机、hip-combo 髋内收外展机、standing-calf 站姿提踵、seated-calf 坐姿提踵、ghd 臀腿挺身架、roman 罗马椅、reverse-hyper 反向挺身机
- M5 `src/data/equipment/weights.ts` 对应类别索引 4。dumbbell 哑铃、barbell 杠铃与杠铃片、bench 可调训练凳、ez 曲杆、preacher 牧师凳、curl-machine 托臂弯举机、trap 六角杠、landmine 地雷管、mat 自重训练垫、step 台阶与踏板、ab-wheel 健腹轮、ab-machine 卷腹机
- M6 `src/data/equipment/cable.ts` 对应类别索引 5。cable 龙门架、mag MAG握把、handle D型单把、rope 三头绳、straight 直杆、cuff 腕带与脚踝带、band 弹力带、slider 滑盘
- M7 `src/data/equipment/gear.ts` 对应类别索引 6。strap 助力带、eight 8字带、wrap 护腕、belt 举重腰带、sleeves 护膝、shoes 深蹲鞋、pad 杠铃垫、collar 杠铃卡扣

- N1~N6 各自独占 src/data/nutrition/ 下 protein.ts、starch.ts、produce.ts、extras.ts、peri.ts、supplements.ts
- T1~T2 各自独占 src/data/programs/ 下 classic.ts、basics.ts
- P1~P3 各自独占 src/data/posing/ 下 front.ts、back.ts、practice.ts
- K1 独占 src/data/peak-week/plan.ts
- D1 独占 src/data/demo-prep-16w.ts

## W3

共 12 位分别独占 src/features/ 下 dashboard、physique、checkin、exercises、equipment、workout、programs、nutrition、peak、recovery、health、coach。每个入口 index.tsx 使用默认导出。公共规则主控负责。

## W4

共 9 位分别拥有 audits/04/ 与 tests/ 同名前缀下的 math、training、nutrition、health、references、desktop、mobile、storage、flows。界面测试在 e2e/ 同名文件。仅主控修改产品。

## W5

上线前独立复核只写 audits/05/publication.md。仅主控负责发布并验收。
