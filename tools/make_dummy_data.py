# Regenerates the dummy data: python3 tools/make_dummy_data.py data
import json, random, sys
random.seed(7)
out = sys.argv[1]
dims = [
 {"id":"immigrate_policy","label":"Immigration policy","low_label":"More open","high_label":"More restrictive"},
 {"id":"environment","label":"Environment vs growth","low_label":"Environment first","high_label":"Growth first"},
 {"id":"lrecon","label":"Economic left–right","low_label":"Economic left","high_label":"Economic right"},
 {"id":"redistribution","label":"Redistribution","low_label":"For redistribution","high_label":"Against redistribution"},
]
topics = [
 {"id":"economy","label_en":"Economy & Finance","label_de":"Wirtschaft & Finanzen","description":"Taxes, inflation, jobs, the budget.","ches_dimension":"lrecon",
  "subtopics":[{"id":"taxes","label_en":"Taxes","label_de":"Steuern"},{"id":"inflation","label_en":"Inflation & prices","label_de":"Inflation & Preise"},{"id":"jobs","label_en":"Jobs","label_de":"Arbeitsmarkt"}]},
 {"id":"migration","label_en":"Migration & Asylum","label_de":"Migration & Asyl","description":"Asylum, integration, borders.","ches_dimension":"immigrate_policy",
  "subtopics":[{"id":"asylum","label_en":"Asylum","label_de":"Asyl"},{"id":"integration","label_en":"Integration","label_de":"Integration"},{"id":"borders","label_en":"Border control","label_de":"Grenzkontrollen"}]},
 {"id":"health","label_en":"Health","label_de":"Gesundheit","description":"The pandemic, hospitals, care.","ches_dimension":None,
  "subtopics":[{"id":"pandemic","label_en":"Pandemic","label_de":"Pandemie"},{"id":"care","label_en":"Care & hospitals","label_de":"Pflege & Kliniken"}]},
 {"id":"environment","label_en":"Environment & Energy","label_de":"Umwelt & Energie","description":"Climate policy, energy supply.","ches_dimension":"environment",
  "subtopics":[{"id":"climate","label_en":"Climate","label_de":"Klima"},{"id":"energy","label_en":"Energy supply","label_de":"Energieversorgung"}]},
 {"id":"security","label_en":"Security & Defence","label_de":"Sicherheit & Verteidigung","description":"The war in Ukraine, the armed forces.","ches_dimension":None,
  "subtopics":[{"id":"ukraine","label_en":"War in Ukraine","label_de":"Krieg in der Ukraine"},{"id":"bundeswehr","label_en":"Armed forces","label_de":"Bundeswehr"}]},
 {"id":"social","label_en":"Social Affairs","label_de":"Soziales","description":"Housing, pensions, social benefits.","ches_dimension":"redistribution",
  "subtopics":[{"id":"housing","label_en":"Housing","label_de":"Wohnen"},{"id":"pensions","label_en":"Pensions","label_de":"Rente"}]},
]
json.dump({"_note":"DUMMY vocabulary. Taisce replaces this with the final topic list.","topics":topics,"dimensions":dims}, open(f"{out}/topics.json","w"), ensure_ascii=False, indent=1)

base = {
 "immigrate_policy":{"Linke":1.5,"Grüne":1.8,"SPD":4.0,"FDP":5.5,"CDU":7.0,"CSU":7.8,"AfD":9.8,"BSW":6.5},
 "environment":{"Grüne":0.8,"Linke":2.5,"SPD":3.5,"CDU":6.0,"CSU":6.5,"FDP":7.0,"AfD":9.5,"BSW":6.0},
 "lrecon":{"Linke":1.0,"BSW":2.0,"SPD":3.5,"Grüne":3.5,"CDU":6.0,"CSU":6.0,"FDP":8.0,"AfD":6.5},
 "redistribution":{"Linke":0.5,"BSW":1.0,"SPD":2.0,"Grüne":2.5,"CDU":6.0,"CSU":5.8,"FDP":8.0,"AfD":6.5},
}
pos=[]
for d,ps in base.items():
  for wave in (2019,2024):
    for p,s in ps.items():
      if p=="BSW" and wave==2019: continue
      shift = 0.0 if wave==2019 else (0.6 if d=="immigrate_policy" and p in ("SPD","CDU","Grüne","FDP") else random.uniform(-0.3,0.3))
      pos.append({"party":p,"dimension":d,"wave":wave,"score":round(min(10,max(0,s+shift)),2)})
json.dump(pos, open(f"{out}/positions.json","w"), ensure_ascii=False, indent=1)

formats=["Maischberger","Caren Miosga","Markus Lanz","ARD Sommerinterview","ZDF Sommerinterview"]
parties=["CDU","CSU","SPD","Grüne","FDP","AfD","Linke","BSW"]
pols=[(f"Politician {chr(65+i)}",parties[i%len(parties)]) for i in range(16)]
weights={2020:{"health":5,"economy":3,"social":2,"environment":2,"migration":1,"security":1},
 2021:{"health":3,"economy":3,"environment":3,"social":2,"migration":2,"security":1},
 2022:{"security":5,"environment":4,"economy":4,"social":2,"migration":1,"health":1},
 2023:{"migration":4,"economy":4,"environment":3,"security":3,"social":2,"health":1},
 2024:{"migration":5,"economy":4,"security":3,"social":2,"environment":1,"health":1}}
sub={t["id"]:[s["id"] for s in t["subtopics"]] for t in topics}
turns=[]
v=0
for year in range(2020,2025):
  for k in range(4):
    v+=1; vid=f"vid{v:03d}"; fmt=random.choice(formats)
    pol,party=random.choice([p for p in pols if not(p[1]=="BSW" and year<2024)])
    t0=random.randint(30,120)
    for j in range(18):
      is_int = j%2==0
      words = random.randint(15,45) if is_int else random.randint(60,260)
      tw=weights[year]; tp=random.choices(list(tw),list(tw.values()))[0]
      tps=[{"topic":tp,"subtopic":random.choice(sub[tp]),"confidence":round(random.uniform(0.45,0.97),2)}]
      if not is_int and random.random()<0.25:
        tp2=random.choice([x for x in tw if x!=tp]); tps.append({"topic":tp2,"subtopic":random.choice(sub[tp2]),"confidence":round(random.uniform(0.3,0.7),2)})
      turns.append({"turn_id":f"{vid}_t{j+1:03d}","video_id":vid,"format":fmt,"year":year,
        "speaker":"Interviewer" if is_int else pol,"role":"interviewer" if is_int else "politician",
        "party":None if is_int else party,"start_seconds":t0,
        "video_url":None,
        "text":f"[Dummy-Text] {'Frage' if is_int else 'Antwort'} zum Thema {next(t['label_de'] for t in topics if t['id']==tp)} …",
        "n_words":words,"topics":tps})
      t0+=words//2+random.randint(5,40)
json.dump(turns, open(f"{out}/turns.json","w"), ensure_ascii=False, indent=0)
print(len(turns),"turns")
