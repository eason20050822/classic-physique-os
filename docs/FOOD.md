# 食材矩阵

项目根目录 artifacts/usda.tsv 由 python scripts/usda.py 从 [USDA FoodData Central 的 2018 SR Legacy 原始表](https://fdc.nal.usda.gov/download-datasets/) 提取 7793 条成分记录，每行依次为 FDC 号、英文名、蛋白质、碳水化合物、脂肪、纤维、钠、钾。每 100 克可食部，以前四项 g 和后两项 mg 表示。只选择六个值都有的行，保留原始精度，严禁用 - 代替零。食品重量要与 USDA 的生、熟、干、可直接食用状态保持一致，不要把熟重写成生重。

每个工作包采用下面模式，额外命名导出 fdcIds 供审计与展示。见 src/data/food-record.ts。

    import {foodRecords} from '../food-record'
    const {foods,fdcIds}=foodRecords([
      ['rice','长粒白米','谷物','干重',80,2.5,'用煮好后整锅净重除以干米净重，校准吸水率。',169756,7.13,79.95,0.66,1.3,5,115],
    ])
    export {fdcIds}
    export default foods
    export const references = ['https://fdc.nal.usda.gov/download-datasets/']

每个模块至少 24 项。note 是有差异且能用的称量或备餐建议，写清何种食用部分、烹饪方法、原料差异。portion 是典型一份在 basis 下的克数，yieldFactor 为熟重/原始重近似系数，同一食材不同批次或烹饪方法差异较大。可参考 [USDA 出成率测量方法](https://www.ars.usda.gov/northeast-area/beltsville-md-bhnrc/beltsville-human-nutrition-research-center/methods-and-application-of-food-composition-laboratory/mafcl-site-pages/cooking-yields)。即食食品系数设为 1。所有内容成年人一般膳食用途，不提供治疗建议。

## 互斥范围与固定 ID

- protein.ts 肉禽、蛋与水产。必须有 chicken=171077，lean-beef=171790，cod=171955，egg-white=172183，egg=171287，salmon=175167。另选不少于 18 种不同品类，不用油浸或额外注液产品充数。
- starch.ts 米、麦、面、谷物、主食制品、薯类。必须有 rice=169756，brown-rice=169703，oats=173904，rice-cream=173900，potato=170026，sweet-potato=168482。另选不少于 18 种。
- produce.ts 常用水果与蔬菜，排除薯类、豆类、坚果和油脂。必须有 broccoli=170379，spinach=168462，banana=173944，blueberry=171711。另选至少 20 种。
- extras.ts 乳品、豆类、坚果、油脂和常用补给。必须有 yogurt=170894，milk=171269，almond=170567，olive-oil=171413，peanut-butter=172470，tofu=172475（硫酸钙点制高蛋白硬豆腐），另选至少 18 种。可包含少量调味品，如食盐，避免浓度单位误读。

不需重跑下载。通过 PowerShell Get-Content | Select-String 找到需要的行。单独对自己的模块运行 npx tsx scripts/check-module.ts src/data/nutrition/文件名.ts，随后用 npx prettier --write 格式化该文件。
