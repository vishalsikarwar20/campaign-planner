"""Reproducible fictional histories, independent of external datasets."""
from datetime import date, timedelta
from random import Random

CAMPAIGNS = [
    ("forma", "Forma Studio", "Spring collection", "fulfilled orders", "Return rate", 8, 10000, [
        ("Studio edit", "Instagram", "Reels", "New shoppers", 11, 5, 4200),
        ("Brand search", "Google", "Search", "High intent", 13, 4, 3200),
        ("Lookbook", "Facebook", "Feed", "Returning visitors", 16, 7, 3000),
        ("Unboxing", "TikTok", "In-feed", "New shoppers", 9, 12, 3800),
        ("Weekend drop", "YouTube", "Shorts", "New shoppers", 14, 6, 2000),
    ]),
    ("orbit", "Orbit Cloud", "Team workspace", "qualified trials", "Disqualification rate", 12, 15000, [
        ("Team demo", "LinkedIn", "Feed", "Team leads", 38, 6, 6200),
        ("Product search", "Google", "Search", "High intent", 31, 9, 5400),
        ("Workflow tour", "YouTube", "Pre-roll", "Developers", 49, 8, 4300),
        ("Trial offer", "Facebook", "Feed", "New visitors", 28, 18, 2500),
        ("Customer story", "LinkedIn", "Video", "Executives", 45, 11, 3000),
    ]),
    ("stride", "Stride Health", "Summer training", "verified installs", "7-day uninstall rate", 10, 8000, [
        ("First run", "TikTok", "In-feed", "New runners", 4, 8, 2300),
        ("Goal tracker", "Instagram", "Stories", "Returning visitors", 6, 5, 3000),
        ("Training plan", "Google", "Search", "High intent", 7, 6, 1800),
        ("Race day", "YouTube", "Shorts", "New runners", 3, 15, 2000),
        ("Community", "Facebook", "Feed", "Local clubs", 5, 9, 2500),
    ]),
]


def catalog():
    rng = Random(142)
    result = {}
    cutoff = date(2026, 6, 30)
    for key, client, name, event, guard, limit, budget, placements in CAMPAIGNS:
        ads = []
        for i, (ad, channel, placement, audience, cost, rate, cap) in enumerate(placements):
            uid = f"{key}-{i+1}"
            history = []
            for week in range(28):
                day = cutoff - timedelta(days=14 + (27-week)*7)
                spend = rng.randint(900, 2200)
                actual = cost * (1.10 - week / 200) * rng.uniform(.86, 1.15)
                count = round(spend / actual)
                clicks = max(count*2, round(spend / rng.uniform(.85, 1.6)))
                history.append(dict(id=f"{uid}-w{week+1}", date=day.isoformat(),
                                    published=(day+timedelta(days=7)).isoformat(),
                                    spend=spend, results=count, clicks=clicks,
                                    impressions=clicks*rng.randint(24, 60)))
            ads.append(dict(id=uid, name=ad, channel=channel, placement=placement, audience=audience,
                            cap=cap, history=history, reviewed=100, adverse=rate,
                            review=f"{uid}-review", status="pending" if i == 4 else "confirmed"))
        result[key] = dict(id=key, client=client, name=name, event=event, guard=guard, limit=limit,
                           budget=budget, as_of=cutoff.isoformat(), ads=ads)
    return result


DATA = catalog()
