"""Resolve PubMed IDs through NCBI ESummary. Save bibliographic metadata only."""
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen
import json
import re
import time

root = Path(__file__).resolve().parents[1]
directory = root / 'src/data'
ids = sorted({pmid for path in directory.rglob('*.ts')
              for pmid in re.findall(r'https://pubmed\.ncbi\.nlm\.nih\.gov/(\d+)',path.read_text(encoding='utf8'))})
filename=directory/'studies.json'
cached=json.loads(filename.read_text(encoding='utf8')) if filename.exists() else {}
table={i:cached[i] for i in ids if i in cached}
missing=[i for i in ids if i not in table]
for i in range(0,len(missing),25):
    group=missing[i:i+25]
    query=urlencode({'db':'pubmed','id':','.join(group),'retmode':'json','tool':'FormaPrep'})
    url='https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?'+query
    with urlopen(Request(url,headers={'User-Agent':'FormaPrep / 1'}),timeout=25) as response:
        data=json.load(response)['result']
    for pmid in group:
        paper=data[pmid]
        if not paper.get('title') or paper.get('error'):
            raise ValueError('Missing PubMed record '+pmid)
        record={'journal':paper['source'],'year':paper['pubdate'][:4],
                'title':paper['title']}
        doi=next((v['value'] for v in paper.get('articleids',[]) if v['idtype']=='doi'),None)
        if doi:
            record['doi']=doi
        table[pmid]=record
    time.sleep(.45)
print('PubMed records:',len(table),'DOIs:',sum('doi' in r for r in table.values()))
filename.write_text(json.dumps(table,indent=2,ensure_ascii=False,sort_keys=True)+'\n',encoding='utf8')
