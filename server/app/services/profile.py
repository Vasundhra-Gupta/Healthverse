"""BMI, calorie target, and profile serialization."""
from ..models import User


ACTIVITY_FACTORS = {
    "sedentary": 1.2,
    "light": 1.375,
    "moderate": 1.55,
    "active": 1.725,
}


def bmi(weight_kg: float, height_cm: float) -> float:
    m = height_cm / 100
    return round(weight_kg / (m * m), 1)


def bmi_category(value: float) -> str:
    if value < 18.5:
        return "underweight"
    if value < 25:
        return "healthy"
    if value < 30:
        return "overweight"
    return "obese"


def calorie_target(user: User) -> tuple[int, bool]:
    """Mifflin-St Jeor × activity factor with goal adjustment. Returns (kcal, is_estimate)."""
    if not (user.age and user.height_cm and user.weight_kg):
        return 2000, True

    sex_adj = 5 if user.sex == "male" else -161 if user.sex == "female" else -78
    bmr = 10 * user.weight_kg + 6.25 * user.height_cm - 5 * user.age + sex_adj
    factor = ACTIVITY_FACTORS.get(user.activity_level, 1.375)
    total = bmr * factor

    if user.goal_type == "lose_weight":
        total -= 450
    elif user.goal_type == "gain_muscle":
        total += 300

    total = max(1200, total)
    return int(round(total / 10) * 10), False


def goal_phrase(user: User) -> str:
    if user.goals:
        return user.goals.split(",")[0].strip()
    labels = {
        "lose_weight": "lose weight",
        "gain_muscle": "gain muscle",
        "maintain": "maintain your weight",
        "eat_healthier": "eat healthier",
        "manage_condition": "manage your condition",
    }
    return labels.get(user.goal_type or "", "feel healthier")


def profile_dict(user: User) -> dict:
    b = bmi(user.weight_kg, user.height_cm) if user.weight_kg and user.height_cm else None
    target, estimate = calorie_target(user)
    complete = all([
        user.age, user.sex, user.height_cm, user.weight_kg, user.goal_type
    ])
    return {
        "id": user.id,
        "email": user.email,
        "name": user.name,
        "goals": user.goals,
        "preferences": user.preferences,
        "allergies": user.allergies,
        "conditions": user.conditions,
        "age": user.age,
        "sex": user.sex,
        "height_cm": user.height_cm,
        "weight_kg": user.weight_kg,
        "activity_level": user.activity_level,
        "goal_type": user.goal_type,
        "bmi": b,
        "bmi_category": bmi_category(b) if b is not None else None,
        "calorie_target": target,
        "calorie_target_is_estimate": estimate,
        "profile_complete": complete,
    }