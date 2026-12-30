from datetime import date, timedelta
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field, EmailStr, PastDate, field_validator
from psycopg.types.json import Jsonb

groups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]
Flag = Literal[0, 1]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True, allow_inf_nan=False)


# NBTC 2025, whole blood (350 mL). These two checks cannot grant clearance.
MIN_WEIGHT = 45
MIN_HB = 12.5


def deferrals(p):
    reasons = []
    if p["Weight_kg"] < MIN_WEIGHT:
        reasons.append("Weight below 45 kg")
    if p["Hemoglobin_gdl"] < MIN_HB:
        reasons.append("Hemoglobin below 12.5 g/dL")
    return reasons


class Profile(Input):
    name: str = Field(min_length=2, max_length=100)
    phone: str = Field(min_length=5, max_length=25, pattern=r"^[+0-9 ()-]+$")
    email: EmailStr | None = None
    birth_date: PastDate
    Gender: Literal[0, 1, 2]
    Blood_Group: int = Field(ge=0, le=7)
    City: int = Field(ge=0, le=19)
    Weight_kg: float = Field(gt=0, le=1000)
    Height_cm: float = Field(ge=1, le=350)
    Hemoglobin_gdl: float = Field(gt=0, le=100)
    Systolic_BP: int = Field(gt=0, le=500)
    Diastolic_BP: int = Field(gt=0, le=500)
    Diabetes: Flag
    Hypertension: Flag
    Recent_Surgery: Flag
    Chronic_Illness: Flag
    Alcohol_Use: Literal[0, 1, 2]
    Smoking: Flag
    Eligible_To_Donate: Flag

    def stored(self):
        data = self.model_dump(mode="json")
        if deferrals(data):
            data["Eligible_To_Donate"] = 0
        return data


class Donation(Input):
    donated_on: date
    volume_cc: int = Field(gt=0, le=10000)

    @field_validator("donated_on")
    @classmethod
    def check_date(cls, value):
        if value > date.today():
            raise ValueError("Donation date cannot be in the future")
        return value


class Prediction(Input):
    model: Literal["LightGBM", "TabNet"] | None = None


class Filters(Input):
    q: str = Field(default="", max_length=100)
    group: int | None = Field(default=None, ge=0, le=7)
    city: int | None = Field(default=None, ge=0, le=19)
    page: int = Field(default=1, ge=1, le=1000000)


def months(start, today):
    if not start:
        return None
    return (today.year-start.year)*12 + today.month-start.month - (today.day < start.day)


def summary(row):
    p = row["profile"]
    today = date.today()
    # History and age are derived on read so time-dependent inputs stay current.
    reasons = deferrals(p)
    return {**p, "reasons":reasons,
            "Eligible_To_Donate":0 if reasons else p["Eligible_To_Donate"], "id":row["id"], "demo":row["demo_key"] is not None,
            "Age":months(date.fromisoformat(p["birth_date"]),today)//12,
            "BMI":round(p["Weight_kg"]/(p["Height_cm"]/100)**2,1),
            "State":p["City"] % 15,
            "Total_Past_Donations":row["count"], "Total_Blood_Donated_cc":row["volume"],
            "Months_Since_First_Donation":months(row["first"],today),
            "Months_Since_Last_Donation":months(row["last"],today),
            "last":row["last"]}


records = """SELECT d.*, count(h.donated_on) AS count, coalesce(sum(h.volume_cc),0) AS volume,
             min(h.donated_on) AS first, max(h.donated_on) AS last
             FROM donors d LEFT JOIN donations h
             ON (d.organization_id,d.id)=(h.organization_id,h.donor_id)
             WHERE d.organization_id=%s """


def owned(c, org, uid):
    row = c.execute("SELECT profile FROM donors WHERE organization_id=%s AND id=%s FOR UPDATE",
                    (org,uid)).fetchone()
    if not row:
        raise HTTPException(404,"Donor not found.")
    return row["profile"]


def router(db, current):
    api = APIRouter(prefix="/api/donors")

    def organization(user=Depends(current)):
        if user["role"] != "organization":
            raise HTTPException(403,"Approved organization required.")
        return user["id"]

    @api.post("/search")
    def search(f: Filters, org=Depends(organization)):
        with db() as c:
            stats = c.execute("""SELECT count(*) AS total,
                count(*) FILTER (WHERE profile->>'Eligible_To_Donate'='1'
                    AND (profile->>'Weight_kg')::numeric >= %s
                    AND (profile->>'Hemoglobin_gdl')::numeric >= %s) AS eligible,
                (SELECT count(*) FROM donations WHERE organization_id=%s) AS donations
                FROM donors WHERE organization_id=%s""",(MIN_WEIGHT,MIN_HB,org,org)).fetchone()
            rows = c.execute(records+"""
                AND strpos(lower(concat_ws(' ',d.id,d.profile->>'name',d.profile->>'phone',
                    d.profile->>'email')),lower(%s))>0
                AND (%s::int IS NULL OR (d.profile->>'Blood_Group')::int=%s)
                AND (%s::int IS NULL OR (d.profile->>'City')::int=%s)
                GROUP BY d.id ORDER BY d.id DESC LIMIT 11 OFFSET %s""",
                (org,f.q,f.group,f.group,f.city,f.city,(f.page-1)*10)).fetchall()
            return {**stats,"rows":[summary(r) for r in rows[:10]],"more":len(rows)>10}

    @api.get("")
    def first_page(org=Depends(organization)):
        return search(Filters(),org)

    @api.post("",status_code=201)
    def create(p: Profile, org=Depends(organization)):
        with db() as c:
            return c.execute("INSERT INTO donors(organization_id,profile) VALUES (%s,%s) RETURNING id",
                             (org,Jsonb(p.stored()))).fetchone()

    @api.post("/demo")
    def demo(org=Depends(organization)):
        names = ["Mira Vale","Arun Fern","Tara Brook","Dev Moon","Isha Pine","Neel Lake","Sara Sky","Ravi Moss"]
        with db() as c:
            for i,name in enumerate(names):
                p = Profile(name=name,phone=f"+1 202-555-010{i}",email=f"demo{i}@example.org",
                    birth_date=date(1988+i,3,12),Gender=i%3,Blood_Group=i,City=i%4,
                    Weight_kg=60+i,Height_cm=165+i,Hemoglobin_gdl=13.5,Systolic_BP=120,
                    Diastolic_BP=80,Diabetes=0,Hypertension=0,Recent_Surgery=0,Chronic_Illness=0,
                    Alcohol_Use=i%2,Smoking=0,Eligible_To_Donate=int(i%3!=0))
                row=c.execute("""INSERT INTO donors(organization_id,profile,demo_key)
                    VALUES (%s,%s,%s) ON CONFLICT DO NOTHING RETURNING id""",
                    (org,Jsonb(p.stored()),i)).fetchone()
                if row:
                    for j in range(i%3+1):
                        c.execute("INSERT INTO donations VALUES (%s,%s,%s,350)",
                                  (org,row["id"],date.today()-timedelta(days=32+i*10+j*180)))
        return {"ok":True}

    @api.put("/{uid}")
    def update(uid:int, p:Profile, org=Depends(organization)):
        with db() as c:
            owned(c,org,uid)
            first=c.execute("SELECT min(donated_on) AS first FROM donations WHERE organization_id=%s AND donor_id=%s",
                            (org,uid)).fetchone()["first"]
            if first and p.birth_date>=first:
                raise HTTPException(422,"Birth date must precede donation history.")
            c.execute("UPDATE donors SET profile=%s WHERE organization_id=%s AND id=%s",
                      (Jsonb(p.stored()),org,uid))
            return {"id":uid}

    @api.get("/{uid}/history")
    def history(uid:int, org=Depends(organization)):
        with db() as c:
            owned(c,org,uid)
            return c.execute("""SELECT donated_on,volume_cc FROM donations
                WHERE organization_id=%s AND donor_id=%s ORDER BY donated_on DESC""",(org,uid)).fetchall()

    @api.post("/{uid}/history",status_code=201)
    def record(uid:int, entry:Donation, org=Depends(organization)):
        with db() as c:
            p=owned(c,org,uid)
            if entry.donated_on<=date.fromisoformat(p["birth_date"]):
                raise HTTPException(422,"Donation must be after birth date.")
            row=c.execute("""INSERT INTO donations VALUES (%s,%s,%s,%s)
                ON CONFLICT DO NOTHING RETURNING donated_on""",(org,uid,entry.donated_on,entry.volume_cc)).fetchone()
            if not row:
                raise HTTPException(409,"A donation already exists on this date.")
            return row

    @api.get("/analytics/importance")
    def feature_importance(org=Depends(organization)):
        from backend.predictions import overall
        return overall

    @api.post("/{uid}/prediction")
    def prediction(uid: int, request: Prediction, org=Depends(organization)):
        with db() as c:
            row = c.execute(records + " AND d.id=%s GROUP BY d.id", (org, uid)).fetchone()
        if not row:
            raise HTTPException(404, "Donor not found.")
        if request.model is None:
            profile = summary(row)
            if not profile["Eligible_To_Donate"]:
                reasons = profile["reasons"] or ["The donor record has no staff clearance. Ask the screening team for details."]
                return {"status":"deferred" if profile["reasons"] else "review", "reasons":reasons}
            if not row["count"]:
                return {"status":"no_history"}
            from backend.predictions import return_estimate
            return {"status":"screened", **return_estimate(profile)}
        if not row["count"]:
            raise HTTPException(422, "At least one recorded donation is required.")
        from backend.predictions import predict
        return {"donor_id": uid, "model": request.model, "horizon_months": 6,
                "return_probability": predict(summary(row), request.model)}

    return api
