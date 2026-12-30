#!/usr/bin/env python3
"""The monster numbers of the attack test, from the System Reference Document 5.1 (CC BY 4.0).

  python3 qa/srd/monsters.py                     check source.json and write the table into index.html
  python3 qa/srd/monsters.py --check             check only, and that index.html holds exactly this table
  python3 qa/srd/monsters.py --extract PACKAGE   make source.json again from the unpacked npm package
                                                 @opencharacter/5e-srd-5.1 (0.4.1, CC-BY-4.0)
  python3 qa/srd/monsters.py --compare FILE      also list where another SRD 5.1 copy differs (monsters.json
                                                 of the npm package dnd5-srd 1.0.0)

source.json holds the fields and the SRD's own text of each action, for the built-in monsters whose exact name is
in the SRD. Every number that goes into the app is checked against that text. The reminders (NOTES) are our own words.
"""
import json, re, sys, os
HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.join(HERE, "..", "..", "index.html")
SRC = os.path.join(HERE, "source.json")
AB = ["str", "dex", "con", "int", "wis", "cha"]
FULL = dict(zip(AB, ["Strength", "Dexterity", "Constitution", "Intelligence", "Wisdom", "Charisma"]))
OUT = ["Goblin Boss", "Skeleton Archer", "Banshee", "Giant", "Bear", "Mind Flayer", "Beholder", "Young Dragon",
       "Wyrmling", "Demon", "Elemental", "Golem", "Broom of Animated Attack"]   # not in the SRD: no numbers

# After a hit, for the DM alone. {t} is the one who was hit; the second part is a condition the app has.
DRAIN = "{t} must make a DC %d Constitution save. If it fails, {t}’s maximum hit points drop by this damage until a long rest; at 0 {t} dies."
NOTES = {
  "ghoul.claws": ("{t} must make a DC 10 Constitution save or be paralyzed for up to 1 minute, with a new save at the end of each turn. Elves and undead are safe.", "Paralyzed"),
  "ghast.claws": ("{t} must make a DC 10 Constitution save or be paralyzed for up to 1 minute, with a new save at the end of each turn. Undead are safe.", "Paralyzed"),
  "wight.life-drain": (DRAIN % 13, ""), "wraith.life-drain": (DRAIN % 14, ""), "specter.life-drain": (DRAIN % 10, ""),
  "shadow.strength-drain": ("{t} loses 1d4 Strength until the next rest. At 0 Strength, {t} dies.", ""),
  "vampire-spawn.claws": ("Instead of the damage, the claws can grapple {t} (escape DC 13).", "Grappled"),
  "vampire-spawn.bite": ("Only on someone willing, grappled, restrained or incapacitated. {t}’s maximum hit points drop by the necrotic damage until a long rest, and the vampire heals as much.", ""),
  "vampire.unarmed-strike": ("Instead of the damage, the strike can grapple {t} (escape DC 18).", "Grappled"),
  "vampire.bite": ("Only on someone willing, grappled, restrained or incapacitated. {t}’s maximum hit points drop by the necrotic damage until a long rest, and the vampire heals as much.", ""),
  "lich.paralyzing-touch": ("{t} must make a DC 18 Constitution save or be paralyzed for up to 1 minute, with a new save at the end of each turn.", "Paralyzed"),
  "assassin.shortsword": ("{t} must make a DC 15 Constitution save: 7d6 poison damage, or half of it if the save works.", ""),
  "assassin.light-crossbow": ("{t} must make a DC 15 Constitution save: 7d6 poison damage, or half of it if the save works.", ""),
  "dire-wolf.bite": ("{t} must make a DC 13 Strength save or fall prone.", "Prone"),
  "wolf.bite": ("{t} must make a DC 11 Strength save or fall prone.", "Prone"),
  "giant-spider.bite": ("{t} must make a DC 11 Constitution save: 2d8 poison damage, or half of it if the save works. If the poison brings {t} to 0, {t} is stable, but poisoned and paralyzed for 1 hour.", ""),
  "giant-spider.web": ("{t} is restrained by the web. An action and a DC 12 Strength check break it. The spider can do this again after a 5 or 6 on a d6 at the start of its turn.", "Restrained"),
  "mimic.pseudopod": ("If the mimic looks like an object, {t} sticks to it: grappled, escape DC 13.", "Grappled"),
  "imp.sting": ("{t} must make a DC 11 Constitution save: 3d6 poison damage, or half of it if the save works.", ""),
  "rug-of-smothering.smother": ("Medium or smaller only. {t} is grappled (escape DC 13), restrained and blinded, can’t breathe, and takes 2d6 + 3 bludgeoning damage at the start of each turn.", "Grappled"),
  "shambling-mound.slam": ("If both slams hit {t} and {t} is Medium or smaller, {t} is grappled (escape DC 14) and engulfed.", "Grappled"),
  "werewolf.bite": ("If {t} is a humanoid: a DC 12 Constitution save, or {t} catches the werewolf’s curse.", ""),
}
# Multiattack: ways to do it; each way is a list of attacks, each one of the names given. "!" needs the one before to hit.
SWORD = ["Longsword", "Longsword (Two Hands)"]
MULTI = {
  "Wight": [[SWORD + ["Life Drain"], SWORD], [["Longbow"], ["Longbow"]]],
  "Vampire Spawn": [[["Claws", "Bite"], ["Claws"]]],
  "Vampire": [[["Unarmed Strike", "Bite"], ["Unarmed Strike"]]],
  "Troll": [[["Bite"], ["Claw"], ["Claw"]]],
  "Hill Giant": [[["Greatclub"]] * 2], "Fire Giant": [[["Greatsword"]] * 2], "Frost Giant": [[["Greataxe"]] * 2],
  "Bandit Captain": [[["Scimitar"], ["Scimitar"], ["Dagger"]], [["Dagger"], ["Dagger"]]],
  "Cult Fanatic": [[["Dagger"]] * 2], "Knight": [[["Greatsword"]] * 2], "Assassin": [[["Shortsword"]] * 2],
  "Owlbear": [[["Beak"], ["Claws"]]], "Gargoyle": [[["Bite"], ["Claws"]]], "Animated Armor": [[["Slam"]] * 2],
  "Grick": [[["Tentacles"], ["!Beak"]]], "Shambling Mound": [[["Slam"]] * 2],
  "Werewolf": [[["Spear", "Spear (Two Hands)"]] * 2, [["Bite"], ["Claws"]]],
}

def bestiary(html):
    i = html.index("const Bestiary5e = {")
    return {n: int(hp) for n, hp in re.findall(r'\{ name: "([^"]+)",\s+aliases: \[[^\]]*\], hp: (\d+)', html[i:i + 20000])}

def extract(pkg):
    d = json.load(open(os.path.join(pkg, "dist", "release.json"))); t = json.load(open(os.path.join(pkg, "dist", "i18n", "en.json")))
    by = {t[k]: k[:-5] for k in t if re.fullmatch(r"monsters\.[a-z0-9-]+\.name", k)}
    all_, out = {x["id"]: x.get("fields", {}) for x in d["content"]}, {}
    keep = AB + ["ac", "hp", "cr", "creatureType", "saves", "damageResistances", "damageImmunities", "damageVulnerabilities"]
    for n in bestiary(open(APP, encoding="utf8").read()):
        if n not in by: continue
        ident = by[n]
        acts = [(i, f) for i, f in all_.items() if i.startswith(ident + ".") and (f.get("kind", "action") == "action" or i.endswith(".spellcasting"))]
        out[n] = {"id": ident[9:], **{k: all_[ident][k] for k in keep if k in all_[ident]},
                  "actions": [{"id": i[len(ident) + 1:], "name": t[i + ".name"], "text": "" if i.endswith(".spellcasting") else t[i + ".description"], **{k: v for k, v in f.items() if k not in ("order", "kind")}} for i, f in sorted(acts, key=lambda x: x[1]["order"])]}
    json.dump({"from": d["manifest"]["credit"], "monsters": out}, open(SRC, "w", encoding="utf8"), ensure_ascii=False, indent=1)
    print("source.json:", len(out), "monsters")

def dice(s):
    m = re.fullmatch(r"(\d+)d(\d+)(?: ([+-]) (\d+))?", s)
    return [int(m[1]), int(m[2]), int((m[3] or "+") + (m[4] or "0"))]

def build(problems):
    src, table = json.load(open(SRC, encoding="utf8"))["monsters"], {}
    used = set()
    bad = lambda *a: problems.append(" ".join(str(x) for x in a))
    for n, m in src.items():
        prof = 2 + max(0, (int(m["cr"]) - 1) // 4) if m["cr"] >= 1 else 2
        e = {"ac": m["ac"], "hp": m["hp"], "sv": [(m[a] - 10) // 2 + (prof if "save." + a in m.get("saves", []) else 0) for a in AB]}
        if m["creatureType"] in ("undead", "fiend"): e["kind"] = m["creatureType"]
        for k, f in (("resistant", "damageResistances"), ("immune", "damageImmunities"), ("vulnerable", "damageVulnerabilities")):
            if m.get(f): e[k] = [x.replace("damage.", "") for x in m[f]]
        atks, other = [], []
        for a in m["actions"]:
            name, text = re.sub(r"\s*\([^)]*(Form|Beast)[^)]*\)", "", a["name"]), re.sub(r"\*", "", a["text"])
            if "Multiattack" in name: e["_multi"] = text; continue
            if "attack" not in a: other.append(a["name"]); continue
            at = {"name": name, "hit": a["toHit"]}
            if a.get("reach") is not None: at["reach"] = a["reach"]
            if a.get("normalRange"): at["range"] = [a["normalRange"], a["longRange"]]
            if a.get("spell"): at["spell"] = 1
            if a.get("damage"): at["dmg"] = dice(a["damage"]) + [a["damageType"]]
            if a.get("damage2"): at["dmg2"] = dice(a["damage2"]) + [a["damage2Type"]]
            # --- every number against the text of the action
            where = n + " / " + name
            if not re.search(r"\+%d to hit" % a["toHit"], text): bad(where, "to hit", a["toHit"])
            r = re.search(r"reach (\d+) ?ft", text)
            if (int(r[1]) if r else None) != at.get("reach"): bad(where, "reach", at.get("reach"), "text", r and r[1])
            r = re.search(r"range (\d+)(?: ft\.)?/(\d+)", text)
            if ([int(r[1]), int(r[2])] if r else None) != at.get("range"): bad(where, "range", at.get("range"))
            if bool(re.search(r"Spell Attack", text)) != bool(a.get("spell")): bad(where, "spell or weapon")
            found = [(int(v), dice(d), ty) for v, d, ty in re.findall(r"(\d+) \((\d+d\d+(?: [+-] \d+)?)\) (\w+) damage", text)]
            for v, d, ty in found:
                if v != int(d[0] * (d[1] + 1) / 2 + d[2]): bad(where, "average of", d, "is not", v)
            in_text = [d + [ty] for _, d, ty in found]
            for k in ("dmg", "dmg2"):
                if k in at and at[k] not in in_text: bad(where, k, at[k], "not in the text", in_text)
            if "dmg" not in at and name not in ("Web", "Smother"): bad(where, "no damage")
            low = re.search(r"or \d+ \((\d+d\d+)\) (\w+) damage if the swarm has half", text)
            if low: at["low"] = dice(low[1]) + [low[2]]
            note = NOTES.get(m["id"] + "." + a["id"])
            hit = text.split("Hit:")[-1]
            # What is left of the text once the damage is taken out: then there has to be a reminder
            rest = re.sub(r"\d+ \([^)]*\) \w+ damage( plus|, or| or| in melee| at range| if used with two hands( to make a melee attack)?| if the swarm has half of its hit points or fewer)?|[\s.,]", "", hit)
            if note:
                used.add(m["id"] + "." + a["id"])
                at["note"] = note[0]
                if note[1]: at["cond"] = note[1]
                for dc in re.findall(r"DC (\d+)", hit):
                    if "DC " + dc not in note[0]: bad(where, "the reminder lacks DC", dc)
                for ab in re.findall(r"DC \d+ (\w+) sav", hit):
                    if ab not in note[0]: bad(where, "the reminder lacks", ab)
                if a.get("saveDamage") and a["saveDamage"] not in note[0]: bad(where, "the reminder lacks", a["saveDamage"])
            elif len(rest) > 3: bad(where, "has more than damage and no reminder:", hit[:160])
            far = re.search(r"in melee,? or \d+ \((\d+d\d+(?: [+-] \d+)?)\) (\w+) damage at range", text)
            if far:   # the Bugbear's javelin does less when thrown
                near = {k: v for k, v in at.items() if k != "range"}
                atks += [near, {**{k: v for k, v in at.items() if k != "reach"}, "name": name + " (Thrown)", "dmg": dice(far[1]) + [far[2]]}]
            else: atks.append(at)
            two = re.search(r"or \d+ \((\d+d\d+(?: [+-] \d+)?)\) (\w+) damage if used with two hands", text)
            if two: atks.append({**{k: v for k, v in at.items() if k != "range"}, "name": name + " (Two Hands)", "dmg": dice(two[1]) + [two[2]]})
            left = len(found) - sum(k in at for k in ("dmg", "dmg2", "low")) - bool(far) - bool(two) - bool(a.get("saveDamage")) - (name == "Smother")
            if left: bad(where, "damage in the text that is not used:", in_text)
        text = e.pop("_multi", None)
        if bool(text) != (n in MULTI): bad(n, "Multiattack", text)
        if text:
            e["multi"], names = MULTI[n], [a["name"] for a in atks]
            for way in e["multi"]:
                for step in way:
                    for x in step:
                        if x.lstrip("!") not in names: bad(n, "Multiattack names", x)
            word = {"two": 2, "three": 3}.get((re.search(r"\b(two|three)\b", text) or [0, ""])[1], 2)
            if len(e["multi"][0]) != word: bad(n, "Multiattack counts", len(e["multi"][0]), "text:", text)
        e["attacks"] = atks
        if not atks: bad(n, "has no attack")
        if other: e["other"] = other
        table[n] = e
    for k in set(NOTES) - used: bad("a reminder for nothing:", k)
    return table

def compare(table, path):
    d = {x["name"]: x for x in json.load(open(path, encoding="utf8"))}
    for n, e in table.items():
        o = d[n]; diff = []
        if o["armor_class"] != e["ac"]: diff.append(f"AC {e['ac']} / {o['armor_class']}")
        if o["hit_points"] != e["hp"]: diff.append(f"HP {e['hp']} / {o['hit_points']}")
        sv = [(o[FULL[a].lower()] - 10) // 2 for a in AB]
        for p in o["proficiencies"]:
            if p["name"].startswith("Saving Throw"): sv[AB.index(p["name"][-3:].lower())] = p["value"]
        if sv != e["sv"]: diff.append(f"saves {e['sv']} / {sv}")
        for k, f in (("resistant", "damage_resistances"), ("immune", "damage_immunities"), ("vulnerable", "damage_vulnerabilities")):
            a, b = sorted(x for x in e.get(k, []) if not x.startswith("nonm")), sorted(x for x in o[f] if x.isalpha())
            if a != b or any(x.startswith("nonm") for x in e.get(k, [])) != any("non" in x for x in o[f]): diff.append(f"{k} {e.get(k, [])} / {o[f]}")
        theirs = {(a["name"].split(" (")[0], re.search(r"\+(\d+) to hit", a["desc"])[1], tuple(re.findall(r"\((\d+d\d+(?: \+ \d+)?)\)", a["desc"]))) for a in o["actions"] if "to hit" in a["desc"]}
        for a in e["attacks"]:
            mine = "%dd%d%s" % (a["dmg"][0], a["dmg"][1], f" + {a['dmg'][2]}" if a["dmg"][2] else "") if "dmg" in a else None
            if not any(x[0] == a["name"].split(" (")[0] and int(x[1]) == a["hit"] and (not mine or mine in x[2]) for x in theirs): diff.append(f"{a['name']} {a['hit']} {mine}")
        if diff: print(f"  {n}: here / there: " + "; ".join(diff))

def main():
    a = sys.argv[1:]
    if "--extract" in a: extract(a[a.index("--extract") + 1])
    html, problems = open(APP, encoding="utf8").read(), []
    table = build(problems)
    hp = bestiary(html)
    if sorted(set(hp) - set(table)) != sorted(OUT): problems.append("without numbers: %s" % sorted(set(hp) - set(table)))
    for n, e in table.items():
        if hp.get(n) != e["hp"]: problems.append(f"{n}: the app's list has {hp.get(n)} hit points, the SRD {e['hp']}")
    if "--compare" in a: compare(table, a[a.index("--compare") + 1])
    for p in problems: print("PROBLEM", p)
    rows = ",\n".join("          " + json.dumps(n) + ": " + json.dumps({k: v for k, v in e.items()}, ensure_ascii=False, separators=(",", ":")) for n, e in table.items())
    s, t = "        // srd:start (made by qa/srd/monsters.py, don't change it by hand)\n", "        // srd:end\n"
    want = s + "        MONSTERS: {\n" + rows + "\n        },\n" + t
    if s in html:
        i, j = html.index(s), html.index(t) + len(t)
        same = html[i:j] == want
        if "--check" in a:
            if not same: problems.append("index.html"); print("PROBLEM index.html holds another table")
        elif not same and not problems: open(APP, "w", encoding="utf8").write(html[:i] + want + html[j:]); print("index.html: table written")
    print(f"{len(table)} monsters, {sum(len(e['attacks']) for e in table.values())} attacks, {sum('note' in a for e in table.values() for a in e['attacks'])} reminders, {len(want)} bytes, {len(problems)} problems")
    sys.exit(1 if problems else 0)
main()
