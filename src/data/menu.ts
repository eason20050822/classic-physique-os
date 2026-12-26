// Ingredients are amounts in the source food's basis (dry, raw or ready-to-eat).
export type Recipe = { title: string; note: string; items: [id: string, grams: number][] }
export type MenuTheme = {
  id: string
  name: string
  summary: string
  meals: Recipe[]
  combine: [number, number]
}
export const menus: MenuTheme[] = [
  {
    id: 'classic',
    name: '鸡胸与米饭',
    summary: '主食分散到训练前后，晚餐搭配鱼和蔬菜。含蛋、奶、鱼和坚果。',
    meals: [
      {
        title: '蓝莓燕麦碗',
        items: [
          ['oats', 65],
          ['blueberry', 75],
          ['yogurt', 170],
          ['almond', 14],
        ],
        note: '燕麦用水煮稠，稍凉再拌入原味酸奶和蓝莓。杏仁另称，别把铺面一把当一份。',
      },
      {
        title: '菠菜鸡蛋饭',
        items: [
          ['rice', 42],
          ['egg', 100],
          ['egg-white', 85],
          ['spinach', 105],
          ['olive-oil', 4],
        ],
        note: '菠菜焯水沥干。全蛋和蛋白打匀后彻底加热，用秤记录下锅的油。',
      },
      {
        title: '糙米鸡胸便当',
        items: [
          ['brown-rice', 70],
          ['chicken', 160],
          ['broccoli', 155],
          ['olive-oil', 9],
        ],
        note: '鸡胸分薄片，平底锅煎熟。糙米和白米分别计算出成率，再分装熟饭。',
      },
      {
        title: '香蕉米糊',
        items: [
          ['rice-cream', 48],
          ['banana', 110],
          ['milk', 210],
        ],
        note: '米糊干粉用水煮透，加入牛奶和熟香蕉。临近训练时根据胃口减量，乳糖不耐受时换熟悉的替代品。',
      },
      {
        title: '鳕鱼配白米',
        items: [
          ['rice', 85],
          ['cod', 165],
          ['broccoli', 130],
          ['olive-oil', 8],
        ],
        note: '鱼解冻后吸去表面水分再称，充分蒸熟。油计入餐量，酱料另外记录。',
      },
      {
        title: '三文鱼与红薯',
        items: [
          ['salmon', 120],
          ['sweet-potato', 190],
          ['spinach', 105],
        ],
        note: '用烤箱将红薯和鱼分别烤熟，鱼肉本身已有脂肪，额外刷油需另称。',
      },
    ],
    combine: [1, 0],
  },
  {
    id: 'potato',
    name: '瘦牛肉与薯类',
    summary: '薯类和糙米增加饱腹感，训练前保留低脂的易消化选择。含蛋、奶、鱼和花生。',
    meals: [
      {
        title: '香蕉花生燕麦',
        items: [
          ['oats', 66],
          ['milk', 220],
          ['banana', 85],
          ['peanut-butter', 16],
        ],
        note: '先称花生酱净重，拌进煮熟的燕麦。训练前容易反胃时把花生酱移到其他餐。',
      },
      {
        title: '鸡蛋红薯盒',
        items: [
          ['egg', 100],
          ['egg-white', 130],
          ['sweet-potato', 180],
        ],
        note: '红薯蒸熟切块，搭配全熟的鸡蛋和蛋白。带餐时注意冷藏。',
      },
      {
        title: '牛肉土豆碗',
        items: [
          ['lean-beef', 160],
          ['potato', 290],
          ['broccoli', 120],
          ['olive-oil', 9],
        ],
        note: '瘦牛肉末充分炒熟后拌入土豆块。确认包装脂肪比例，避免把肥牛片按瘦肉计算。',
      },
      {
        title: '蓝莓酸奶米糊',
        items: [
          ['rice-cream', 50],
          ['blueberry', 100],
          ['yogurt', 180],
        ],
        note: '米糊先用清水煮好，晾到温热再加酸奶。蓝莓保留整粒，避免把加糖果酱等量代入。',
      },
      {
        title: '菠菜鸡胸饭',
        items: [
          ['chicken', 160],
          ['rice', 85],
          ['spinach', 130],
          ['olive-oil', 8],
        ],
        note: '主食采用白米。训练后先补常规正餐，胃口小时分成两次吃。',
      },
      {
        title: '糙米鱼肉碗',
        items: [
          ['cod', 160],
          ['brown-rice', 58],
          ['broccoli', 135],
          ['olive-oil', 9],
        ],
        note: '蔬菜与鱼分别蒸透，将称好的油拌入糙米。睡前饱胀时提早吃。',
      },
    ],
    combine: [5, 4],
  },
  {
    id: 'ovo',
    name: '蛋奶豆腐',
    summary: '不含肉和鱼，以蛋、奶和豆腐组合。含大豆、蛋、奶和坚果。',
    meals: [
      {
        title: '酸奶燕麦杯',
        items: [
          ['oats', 70],
          ['blueberry', 80],
          ['yogurt', 210],
          ['almond', 12],
        ],
        note: '燕麦提前煮软，分装时把酸奶与水果拌匀。使用无添加糖的产品更接近此处数值。',
      },
      {
        title: '煎蛋土豆饼',
        items: [
          ['potato', 230],
          ['egg', 95],
          ['egg-white', 115],
          ['olive-oil', 6],
        ],
        note: '土豆先蒸熟压碎，再加蛋液煎至中心凝固。避免把额外面粉漏记。',
      },
      {
        title: '糙米豆腐饭',
        items: [
          ['tofu', 190],
          ['brown-rice', 67],
          ['broccoli', 160],
          ['olive-oil', 6],
        ],
        note: '用与条目含水量相近的豆腐，沥去包装水后称，再用少量油煎至热透。',
      },
      {
        title: '牛奶香蕉糊',
        items: [
          ['milk', 220],
          ['rice-cream', 52],
          ['banana', 110],
        ],
        note: '先用水煮米糊，再加奶。若训练时胃肠敏感，提早进食或拆分餐量。',
      },
      {
        title: '菠菜蛋白米饭',
        items: [
          ['egg-white', 200],
          ['egg', 55],
          ['rice', 70],
          ['spinach', 155],
          ['olive-oil', 6],
        ],
        note: '蛋白完全加热后再和米饭混合。调味料单独记录，尤其是酱油。',
      },
      {
        title: '豆腐红薯与酸奶',
        items: [
          ['tofu', 145],
          ['sweet-potato', 160],
          ['yogurt', 155],
        ],
        note: '豆腐与红薯分开蒸热。酸奶可作收尾，留意自己的乳糖耐受。',
      },
    ],
    combine: [1, 0],
  },
]
export const pantry: Record<string, number> = {
  chicken: 171077,
  'lean-beef': 171790,
  cod: 171955,
  'egg-white': 172183,
  egg: 171287,
  salmon: 175167,
  rice: 169756,
  'brown-rice': 169703,
  oats: 173904,
  'rice-cream': 173900,
  potato: 170026,
  'sweet-potato': 168482,
  broccoli: 170379,
  spinach: 168462,
  banana: 173944,
  blueberry: 171711,
  yogurt: 170894,
  milk: 171269,
  almond: 170567,
  'olive-oil': 171413,
  'peanut-butter': 172470,
  tofu: 172475,
}
