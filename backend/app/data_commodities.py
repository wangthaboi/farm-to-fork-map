"""Crop names in each language, so one crop is the same crop everywhere on the site. Reference data only."""

# name, category, featured, Hindi, Nepali, Bengali, other names people type
COMMODITIES = [
    ("Large cardamom", "spice", True, "बड़ी इलायची", "अलैंची", "বড় এলাচ", ["cardamom", "alaichi", "elaichi", "इलायची", "এলাচ"]),
    ("Ginger", "spice", True, "अदरक", "अदुवा", "আদা", ["adrak", "aduwa", "ada"]),
    ("Tea", "tea", True, "चाय", "चिया", "চা", ["darjeeling tea", "chai", "chiya", "cha"]),
    ("Orange", "fruit", True, "संतरा", "सुन्तला", "কমলা", ["mandarin", "santra", "suntala", "komola", "सुन्तोला", "কমলালেবু"]),
    ("Turmeric", "spice", True, "हल्दी", "बेसार", "হলুদ", ["haldi", "besar", "holud"]),
    ("French bean", "vegetable", False, "फ्रेंच बीन", "सिमी", "ফ্রেঞ্চ বিন", ["bean", "simi"]),
    ("Potato", "vegetable", False, "आलू", "आलु", "আলু", ["aloo", "alu"]),
    ("Maize", "grain", False, "मक्का", "मकै", "ভুট্টা", ["corn", "makai", "makka", "bhutta"]),
    ("Rice", "grain", False, "चावल", "चामल", "চাল", ["paddy", "dhan", "धान", "ধান"]),
    ("Cabbage", "vegetable", False, "पत्ता गोभी", "बन्दा", "বাঁধাকপি", ["bandhakopi"]),
    ("Cauliflower", "vegetable", False, "फूल गोभी", "काउली", "ফুলকপি", ["gobi", "gobhi"]),
    ("Tomato", "vegetable", False, "टमाटर", "गोलभेंडा", "টমেটো", ["tamatar", "golbheda"]),
]
