#!/usr/bin/env python3
"""The app's monsters: all 322 of the System Reference Document 5.1 (CC BY 4.0), with their numbers and their text.

  python3 qa/srd/monsters.py                     check source.json and write the table into index.html
  python3 qa/srd/monsters.py --check             check only, and that index.html holds exactly this table
  python3 qa/srd/monsters.py --extract PACKAGE   make source.json again from the unpacked npm package
                                                 @opencharacter/5e-srd-5.1 (0.4.1, CC-BY-4.0)
  python3 qa/srd/monsters.py --compare FILE      also list where another SRD 5.1 copy differs (monsters.json
                                                 of the npm package dnd5-srd 1.0.0, or the newer
                                                 5e-SRD-Monsters.json of the 5e-database project)

source.json holds each monster's fields and the SRD's own text of everything it can do. Every number of an attack, a
save or damage is checked against that text; hit points against the hit dice. The numbers above the text (Armor Class,
abilities, saves, skills) stand in no sentence, so --compare checks them against a copy made by someone else.

The table is one line of JSON for each monster, in a script element the browser doesn't run; the app reads a line when
someone asks for it. An attack: name, hit, reach, range [near, far], spell, dmg and dmg2 [dice, sides, bonus, type],
low (a swarm at half), save and dc, half, note (what else happens), text (the SRD's words). A power: kind (always, day,
roll, legendary, resist, turn), name, text, n (how often a day), on (comes back from this roll), cost.
"""
import json, re, sys, os
HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.join(HERE, "..", "..", "index.html")
SRC = os.path.join(HERE, "source.json")
AB = ["str", "dex", "con", "int", "wis", "cha"]
FULL = dict(zip(AB, ["Strength", "Dexterity", "Constitution", "Intelligence", "Wisdom", "Charisma"]))
SKILL = {"acrobatics": "dex", "animal-handling": "wis", "arcana": "int", "athletics": "str", "deception": "cha", "history": "int",
         "insight": "wis", "intimidation": "cha", "investigation": "int", "medicine": "wis", "nature": "int", "perception": "wis",
         "performance": "cha", "persuasion": "cha", "religion": "int", "sleight-of-hand": "dex", "stealth": "dex", "survival": "wis"}
XP = {0: 10, 0.125: 25, 0.25: 50, 0.5: 100, 1: 200, 2: 450, 3: 700, 4: 1100, 5: 1800, 6: 2300, 7: 2900, 8: 3900, 9: 5000, 10: 5900,
      11: 7200, 12: 8400, 13: 10000, 14: 11500, 15: 13000, 16: 15000, 17: 18000, 18: 20000, 19: 22000, 20: 25000, 21: 33000,
      22: 41000, 23: 50000, 24: 62000, 25: 75000, 26: 90000, 27: 105000, 28: 120000, 29: 135000, 30: 155000}
WEAPON = "bludgeoning, piercing and slashing from "
DAMAGE = {"nonmagical": WEAPON + "nonmagical attacks", "nonmagical-unsilvered": WEAPON + "nonmagical attacks that aren't silvered",
          "nonmagical-not-adamantine": WEAPON + "nonmagical attacks that aren't adamantine", "spell": "damage from spells",
          "piercing-slashing-not-adamantine": "piercing and slashing from nonmagical attacks that aren't adamantine",
          "piercing-magic-weapon-by-good": "piercing from magic weapons wielded by good creatures"}
KNOWS = {"any-one": "any one language", "any-two": "any two languages", "any-four": "any four languages", "any-six": "any six languages",
         "knew-in-life": "the languages it knew in life", "all": "all", "creator-one": "one language known by its creator",
         "up-to-five": "up to five other languages", "understands-creator": "understands the languages of its creator but can't speak",
         "understands-knew-in-life": "understands the languages it knew in life but can't speak", "understands-commands": "understands commands given in any language but can't speak"}
# What a lycanthrope's stat block says beside its numbers
FORMS = {"Werebear": "Armor Class 11 in bear or hybrid form. Speed 40 ft, climb 30 ft in bear or hybrid form.",
         "Wereboar": "Armor Class 11 in boar or hybrid form. Speed 40 ft in boar form.", "Weretiger": "Speed 40 ft in tiger form.",
         "Werewolf": "Armor Class 12 in wolf or hybrid form. Speed 40 ft in wolf form."}
# Two attacks the package leaves as text, because a spell changes them
BY_HAND = {("druid", "quarterstaff"): {"attack": "melee", "toHit": 2, "reach": 5, "damage": "1d6", "damageType": "bludgeoning"},
           ("dryad", "club"): {"attack": "melee", "toHit": 2, "reach": 5, "damage": "1d4", "damageType": "bludgeoning"}}
ACTION = AB + ["order", "kind", "attack", "toHit", "reach", "normalRange", "longRange", "spell", "damage", "damageType", "damage2", "damage2Type",
               "versatileDamage", "save", "saveDc", "saveDamage", "saveDamageType", "saveEffect", "condition", "recharge", "perDay", "perRest", "legendaryCost"]


def extract(pkg):
    d = json.load(open(os.path.join(pkg, "dist", "release.json"), encoding="utf8"))
    t = json.load(open(os.path.join(pkg, "dist", "i18n", "en.json"), encoding="utf8"))
    items, out = {x["id"]: x for x in d["content"]}, {}
    for i, x in items.items():
        if not re.fullmatch(r"monsters\.[a-z0-9-]+", i): continue
        f = x["fields"]
        m = {"id": i[9:], **{k: v for k, v in f.items() if k != "entries" and not k.startswith("innate")}}
        # A few skills are not what the rules would give; the package says by how much
        off = {e["target"][7:]: e["value"] for e in x.get("effects", []) if isinstance(e["target"], str) and e["target"].startswith("skills.")}
        if off: m["skillOff"] = off
        m["actions"] = [{"id": a.split(".")[-1], "name": t[a + ".name"], "text": t[a + ".description"],
                         **{k: v for k, v in items[a]["fields"].items() if k in ACTION}, **BY_HAND.get((i[9:], a.split(".")[-1]), {})}
                        # what depends on a shape stands under the shape, not in the list
                        for a in sorted((a for a in items if a.startswith(i + ".") and a.count(".") == 2), key=lambda a: items[a]["fields"]["order"])]
        out[t[i + ".name"]] = m
    json.dump({"from": d["manifest"]["credit"], "monsters": out}, open(SRC, "w", encoding="utf8"), ensure_ascii=False, indent=1)
    print("source.json:", len(out), "monsters")


def dice(s):
    m = re.fullmatch(r"(\d+)d(\d+)(?: ([+-]) (\d+))?", s)
    return [int(m[1]), int(m[2]), int((m[3] or "+") + (m[4] or "0"))] if m else [0, 0, int(s)]
words = lambda i: re.sub(r"^[a-z]+\.", "", i).replace("-", " ")
title = lambda s: " ".join(w if w in ("of",) else w[0].upper() + w[1:] for w in s.split(" "))
signed = lambda n: ("+%d" if n >= 0 else "−%d") % abs(n)
plain = lambda s: re.sub(r"\*", "", s).replace("’", "'")
mod = lambda v: (v - 10) // 2


def attacks(n, a, bad):
    """One action with a roll to hit: the attack, and more of them for two hands and for throwing"""
    text, where = plain(a["text"]), n + " / " + a["name"]
    at = {"name": a["name"], "hit": a["toHit"]}
    if a.get("reach") is not None: at["reach"] = a["reach"]
    if a.get("normalRange"): at["range"] = [a["normalRange"]] + ([a["longRange"]] if a.get("longRange") else [])
    if a.get("spell"): at["spell"] = 1
    if a.get("damage"): at["dmg"] = dice(str(a["damage"])) + [a["damageType"]]
    if a.get("damage2"): at["dmg2"] = dice(str(a["damage2"])) + [a["damage2Type"]]
    if not re.search(r"\+%d to hit" % a["toHit"], text): bad(where, "to hit", a["toHit"], text[:80])
    r = re.search(r"reach (\d+) ?(?:ft|feet)", text)
    if (int(r[1]) if r else None) != at.get("reach"): bad(where, "reach", at.get("reach"), "text", r and r[1])
    r = re.search(r"ranged? (\d+)(?: ft\.)?(?:/(\d+))?", text)
    if ([int(x) for x in r.groups() if x] if r else None) != at.get("range"): bad(where, "range", at.get("range"), text[:120])
    if bool(re.search(r"Spell Attack", text)) != bool(a.get("spell")): bad(where, "spell or weapon")
    hit = text.split("Hit:", 1)[-1].strip()
    one = r"(?:(\d+) \((\d+d\d+(?: [+-] \d+)?)\)|(\d+)) (\w+) damage"
    if n == "Jackal": hit = hit.replace("(1d4 – 1)", "(1d4 - 1)")
    found = [(int(v or w), dice(d or w), ty) for v, d, w, ty in re.findall(one, hit)]
    for v, d, ty in found:
        if v != int(d[0] * (d[1] + 1) / 2 + d[2]) and not (v == 1 and d[0] * (d[1] + 1) / 2 + d[2] < 1): bad(where, "average of", d, "is not", v)
    in_text = [d + [ty] for _, d, ty in found]
    for k in ("dmg", "dmg2"):
        if k in at and at[k] not in in_text: bad(where, k, at[k], "not in the text", in_text)
    low = re.search(r"or \d+ \((\d+d\d+(?: [+-] \d+)?)\) (\w+) damage if the swarm has half[^.]*", hit)
    if low: at["low"] = dice(low[1]) + [low[2]]
    if a.get("save"):
        if not re.search(r"DC %d %s sav" % (a["saveDc"], FULL[a["save"]]), text): bad(where, "save", a["save"], a["saveDc"])
    # What is left once the damage is taken out: what else happens
    rest = re.sub(r"^%s" % one, "", hit)
    if "dmg2" in at: rest = re.sub(r"^,? (?:plus|and) %s" % one, "", rest)
    far = re.search(r"^ in melee,? or \d+ \((\d+d\d+(?: [+-] \d+)?)\) (\w+) damage at range", rest)
    two = re.search(r"^,? or \d+ \((\d+d\d+(?: [+-] \d+)?)\) (\w+) damage if (?:used with two hands|wielded with two hands)[^.,]*", rest)
    if far: rest = rest[far.end():]
    if two: rest = rest[two.end():]
    if low: rest = rest.replace(low[0], "")
    if "dmg2" in at and two: rest = re.sub(r"^,? plus %s" % one, "", rest)
    more = re.search(r"^,? plus %s\." % one, rest)
    if more and "dmg2" not in at: at["dmg2"] = dice(more[2] or more[3]) + [more[4]]; rest = rest[more.end():]
    if a.get("versatileDamage") and (not two or dice(a["versatileDamage"]) != dice(two[1])): bad(where, "two hands", a["versatileDamage"])
    if two and not a.get("versatileDamage"): bad(where, "two hands only in the text")
    note = re.sub(r"^(?:[\s.,]|and (?=the |if )|plus (?=the ))+", "", rest).strip()
    if note: at["note"] = note[0].upper() + note[1:]
    who = re.search(r"(?:ft\.|feet),? (one [^.]*?)\. ?(?:\n\n)?Hit:", text)
    if who and who[1] not in ("one target", "one creature"): at["note"] = (who[1][0].upper() + who[1][1:] + " only. " + at.get("note", "")).strip()
    if "dmg" not in at and "note" not in at: bad(where, "does nothing")
    if a.get("condition"): at["cond"] = title(words(a["condition"]))
    at["text"] = a["text"].replace("*", "")
    out = [at]
    if far:   # less when thrown
        out = [{k: v for k, v in at.items() if k != "range"}, {**{k: v for k, v in at.items() if k not in ("reach", "text")}, "name": a["name"] + " (Thrown)", "dmg": dice(far[1]) + [far[2]]}]
    if two: out.append({**{k: v for k, v in at.items() if k not in ("range", "text")}, "name": a["name"] + " (Two Hands)", "dmg": dice(two[1]) + [two[2]]})
    return out


def build(problems):
    src, table = json.load(open(SRC, encoding="utf8"))["monsters"], {}
    bad = lambda *a: problems.append(" ".join(str(x) for x in a))
    for n, m in src.items():
        cr = m["cr"]
        prof = 2 + max(0, (int(cr) - 1) // 4)
        d = dice(m["hitDice"])
        if int(d[0] * (d[1] + 1) / 2 + d[2]) != m["hp"]: bad(n, "hit points", m["hp"], "hit dice", m["hitDice"])
        if d[2] != d[0] * mod(m["con"]): bad(n, "hit dice", m["hitDice"], "Constitution", m["con"])
        kind = m["creatureType"]
        e = {"name": n, "size": m["size"].capitalize(), "kind": kind}
        if m.get("subtype"): e["sub"] = words(m["subtype"] if isinstance(m["subtype"], str) else m["subtype"][0])
        if m.get("swarm"): e["swarm"] = 1
        e["align"] = {"any": "any alignment", "neutral-good-or-evil": "neutral good or neutral evil"}.get(m["alignment"], words(m["alignment"]) + (" alignment" if m["alignment"].startswith("any-") else ""))
        e["ac"] = m["ac"]
        why = (["natural armor"] if m.get("naturalArmor") else []) + [words(x) for x in m.get("armor", [])]
        if why: e["acFrom"] = ", ".join(why)
        e["hp"], e["hd"], e["cr"] = m["hp"], m["hitDice"], cr
        if m.get("xp") is not None: e["xp"] = m["xp"]
        e["speed"] = ", ".join([f"{m['speed']} ft"] + [f"{k} {m[k + 'Speed']} ft" + (" (hover)" if k == "fly" and m.get("hover") else "") for k in ("burrow", "climb", "fly", "swim") if m.get(k + "Speed")])
        e["ab"] = [m[a] for a in AB]
        if m.get("saves"): e["saves"] = ", ".join(f"{a.capitalize()} {signed(mod(m[a]) + prof)}" for a in AB if "save." + a in m["saves"])
        skill = {}
        for s in m.get("skills", []):
            k = s[6:]
            skill[k] = mod(m[SKILL[k]]) + prof * (2 if s in m.get("expertise", []) else 1) + m.get("skillOff", {}).get(k, 0)
        if skill: e["skills"] = ", ".join(f"{title(words('x.' + k))} {signed(v)}" for k, v in sorted(skill.items()))
        sees = [f"{k} {m[k]} ft" + (" (blind beyond it)" if k == "blindsight" and m.get("blindBeyond") else "") for k in ("blindsight", "darkvision", "tremorsense", "truesight") if m.get(k)]
        e["senses"] = ", ".join(sees + [f"passive Perception {10 + skill.get('perception', mod(m['wis']))}"])
        for k, f in (("resist", "damageResistances"), ("immune", "damageImmunities"), ("weak", "damageVulnerabilities")):
            if m.get(f): e[k] = "; ".join(filter(None, [", ".join(words(x) for x in m[f] if x.startswith("damage."))] + [DAMAGE[x] for x in m[f] if not x.startswith("damage.")]))
        cond = [words(x) for x in m.get("conditionImmunities", [])] + (["exhaustion"] if m.get("exhaustionImmune") else [])
        if cond: e["cond"] = ", ".join(sorted(cond))
        talk = [title(words(x)) for x in m.get("languages", [])]
        if m.get("languagesNote"): talk.append(KNOWS[m["languagesNote"]])
        if m.get("understands"): talk.append("understands " + " and ".join(", ".join(title(words(x)) for x in m["understands"]).rsplit(", ", 1)) + " but can't speak")
        if m.get("telepathy"): talk.append(f"telepathy {m['telepathy']} ft")
        if talk: e["languages"] = ", ".join(talk)
        if m.get("legendaryActions"): e["legs"] = m["legendaryActions"]
        atk, pw = [], []
        for a in m["actions"]:
            text, kind, where = a["text"].replace("*", ""), a.get("kind", "action"), n + " / " + a["name"]
            flat = plain(a["text"])
            if a["name"].startswith("Multiattack"): atk.insert(0, {"name": a["name"], "note": text, "multi": 1}); continue
            for v, d in re.findall(r"(\d+) \((\d+d\d+(?: [+-] \d+)?)\)", flat):
                dd = dice(d)
                if int(v) != max(1, int(dd[0] * (dd[1] + 1) / 2 + dd[2])): bad(where, "average of", d, "is not", v)
            if "attack" in a:
                atk += attacks(n, a, bad)
                if a.get("recharge"): pw.append({"kind": "roll", "name": a["name"], "on": a["recharge"], "text": "The attack is under Attacks."})
                continue
            if a.get("saveDc") and not re.search(r"DC %d" % a["saveDc"], flat): bad(where, "save DC", a["saveDc"])
            if a.get("save") and FULL[a["save"]] not in flat: bad(where, "save", a["save"])
            if a.get("saveDamage") and str(a["saveDamage"]) not in flat: bad(where, "save damage", a["saveDamage"])
            p = {"kind": "always", "name": a["name"], "text": text}
            if kind == "legendary": p.update(kind="legendary", name=re.sub(r" \(Costs \d Actions\)", "", a["name"]), cost=a["legendaryCost"])
            elif a["name"].startswith("Legendary Resistance"): p.update(kind="resist", name="Legendary Resistance", n=a["perDay"])
            elif a.get("recharge"): p.update(kind="roll", on=a["recharge"])
            elif a.get("perDay"): p.update(kind="day", name=re.sub(r" \(\d+/Day\)", "", a["name"]), n=a["perDay"])
            elif a.get("perRest"): p.update(kind="day", n=1)
            elif re.match(r"(Regeneration|Fire Aura)", a["name"]) or re.search(r"[Aa]t the start of each of (its|the [\w -]+'s) turns", flat) and kind == "trait": p.update(kind="turn")
            elif kind == "action" and a.get("save") and a.get("saveDc"):
                s = {"name": a["name"], "save": a["save"], "dc": a["saveDc"], "note": text}
                if a.get("saveDamage"): s["dmg"] = dice(str(a["saveDamage"])) + [a["saveDamageType"]]
                if a.get("saveEffect") == "half": s["half"] = 1
                if a.get("condition"): s["cond"] = title(words(a["condition"]))
                atk.append(s); continue
            if kind == "reaction": p["name"] += " (Reaction)"
            pw.append(p)
        if n in FORMS: pw.insert(0, {"kind": "always", "name": "In Another Form", "text": FORMS[n]})
        if atk: e["attacks"] = atk
        if pw: e["powers"] = pw
        table[n] = e
    return dict(sorted(table.items()))


def compare(table, path):
    d, miss = {}, []
    for x in json.load(open(path, encoding="utf8")):
        x["proficiencies"] = [p if "name" in p else {"name": p["proficiency"]["name"], "value": p["value"]} for p in x["proficiencies"]]
        if isinstance(x["armor_class"], list): x["armor_class"] = x["armor_class"][0]["value"]
        d[x["name"].lower()] = x
    for n, e in table.items():
        o = d.get(n.lower()) or d.get(n.lower() + ", human form")
        if not o: miss.append(n); continue
        diff = []
        say = lambda what, a, b: diff.append(f"{what} {a} / {b}")
        for what, a, b in (("AC", e["ac"], o["armor_class"]), ("HP", e["hp"], o["hit_points"]), ("CR", e["cr"], o["challenge_rating"]), ("size", e["size"], o["size"]),
                           ("hit dice", e["hd"].split(" ")[0], o["hit_dice"].split(" ")[0]), ("abilities", e["ab"], [o[FULL[a].lower()] for a in AB])):
            if a != b: say(what, a, b)
        sv = {p["name"][-3:].capitalize(): p["value"] for p in o["proficiencies"] if p["name"].startswith("Saving")}
        sk = {p["name"][7:]: p["value"] for p in o["proficiencies"] if p["name"].startswith("Skill")}
        mine = lambda s: {x.rsplit(" ", 1)[0]: int(x.rsplit(" ", 1)[1].replace("−", "-")) for x in s.split(", ")} if s else {}
        if mine(e.get("saves")) != sv: say("saves", e.get("saves"), sv)
        if {k.lower(): v for k, v in mine(e.get("skills")).items()} != {k.lower(): v for k, v in sk.items()}: say("skills", e.get("skills"), sk)
        num = lambda s: sorted(re.findall(r"\d+", s))
        if num(e["speed"]) != num(" ".join(str(v) for v in o["speed"].values())): say("speed", e["speed"], o["speed"])
        if num(e["senses"]) != num(" ".join(str(v) for v in o["senses"].values())): say("senses", e["senses"], o["senses"])
        for k, f in (("resist", "damage_resistances"), ("immune", "damage_immunities"), ("weak", "damage_vulnerabilities")):
            kinds = lambda s: sorted(set(re.findall(r"acid|cold|fire|force|lightning|necrotic|poison|psychic|radiant|thunder|bludgeoning|piercing|slashing|nonmagical", s.lower().replace("non-magical", "nonmagical").replace("nonmagic ", "nonmagical "))))
            if kinds(e.get(k, "")) != kinds(" ".join(o[f])): say(k, e.get(k), o[f])
        theirs = " ".join(a["desc"] for a in o.get("actions", []))
        for a in e.get("attacks", []):
            if "hit" in a and f"+{a['hit']} to hit" not in theirs: say(a["name"], a["hit"], "not there")
        back = lambda x: re.search(r"Recharge (\d)", x["name"] + (f" Recharge {x['usage']['min_value']}" if x.get("usage", {}).get("min_value") else ""))
        ends = {re.sub(r" \(.*", "", x["name"]): back(x) for x in o.get("actions", []) + o.get("special_abilities", [])}
        for p in e.get("powers", []):
            if p["kind"] == "roll" and p["name"] in ends and (not ends[p["name"]] or int(ends[p["name"]][1]) != p["on"]): say(p["name"], p["on"], ends[p["name"]] and ends[p["name"]][0])
        for x in (o.get("actions", []) + o.get("legendary_actions", []) + o.get("reactions", [])):      # is anything missing here?
            names = " ".join(a["name"] for a in e.get("attacks", []) + e.get("powers", [])).lower()
            if re.sub(r" \(.*", "", x["name"]).lower() not in names: say("missing", "", x["name"])
        if diff: print(f"  {n}: here / there: " + "; ".join(diff))
    print("not in the other copy:", miss)


def main():
    a = sys.argv[1:]
    if "--extract" in a: extract(a[a.index("--extract") + 1])
    html, problems = open(APP, encoding="utf8").read(), []
    table = build(problems)
    if len(table) != 322: problems.append(f"{len(table)} monsters")
    # The app's own list of before keeps its hit points: they have to be the SRD's
    i = html.index("const Bestiary5e = {")
    for n, hp in re.findall(r'\{ name: "([^"]+)",\s+aliases: \[[^\]]*\], hp: (\d+)', html[i:i + 20000]):
        if n in table and table[n]["hp"] != int(hp): problems.append(f"{n}: the app's list has {hp} hit points, the SRD {table[n]['hp']}")
    if "--compare" in a: compare(table, a[a.index("--compare") + 1])
    for p in problems: print("PROBLEM", p)
    rows = "\n".join(json.dumps(e, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c") for e in table.values())
    s, t = '  <script type="text/plain" id="srd-monsters">', "</script>\n"
    want = s + "\n" + rows + "\n" + t
    if s in html:
        i = html.index(s); j = html.index(t, i) + len(t)
        same = html[i:j] == want
        if "--check" in a:
            if not same: problems.append("index.html"); print("PROBLEM index.html holds another table")
        elif not same and not problems: open(APP, "w", encoding="utf8").write(html[:i] + want + html[j:]); print("index.html: table written")
    print(f"{len(table)} monsters, {sum('hit' in a for e in table.values() for a in e.get('attacks', []))} attacks to hit, {sum('save' in a for e in table.values() for a in e.get('attacks', []))} with a save, {sum(len(e.get('powers', [])) for e in table.values())} powers, {len(want.encode())} bytes, {len(problems)} problems")
    sys.exit(1 if problems else 0)
main()
