"""Download USDA SR Legacy once and extract only the six measured nutrients used by FORMA."""
from pathlib import Path
import csv
import json
from io import TextIOWrapper
from urllib.request import urlretrieve
from zipfile import ZipFile

source = "https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip"
folder = Path(__file__).resolve().parents[1] / 'artifacts'
folder.mkdir(exist_ok=True)
dataset = folder / 'usda.zip'
if not dataset.exists():
    urlretrieve(source, dataset)
keys = {'1003': 'protein', '1005': 'carbs', '1004': 'fat', '1079': 'fiber', '1093': 'sodium', '1092': 'potassium'}
with ZipFile(dataset) as zipfile:
    def table(name):
        csvfile = next(n for n in zipfile.namelist() if n.split('/')[-1] == name + '.csv')
        return csv.DictReader(TextIOWrapper(zipfile.open(csvfile), encoding='utf-8-sig'))
    data = {r['fdc_id']: {'description': r['description']} for r in table('food')}
    for n in table('food_nutrient'):
        if n['nutrient_id'] in keys and n['amount'] and n['fdc_id'] in data:
            data[n['fdc_id']][keys[n['nutrient_id']]] = float(n['amount'])
    (folder / 'usda.json').write_text(json.dumps(data, ensure_ascii=False), encoding='utf8')
    with (folder / 'usda.tsv').open('w', encoding='utf8') as file:
        for num, row in data.items():
            print(num, row['description'], *(row.get(k, '-') for k in keys.values()), sep='\t', file=file)
    print('USDA SR Legacy rows:', len(data))
