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
    ("Milk", "dairy", False, "दूध", "दूध", "দুধ", ["doodh", "dudh", "cow milk", "buffalo milk"]),
    ("Ghee", "dairy", False, "घी", "घ्यू", "ঘি", ["ghiu", "clarified butter"]),
    ("Paneer", "dairy", False, "पनीर", "पनिर", "পনির", ["cottage cheese"]),
    ("Chhurpi", "dairy", False, "छुरपी", "छुर्पी", "ছুরপি", ["churpi", "chhurpi cheese"]),
    ("Egg", "livestock", False, "अंडा", "अण्डा", "ডিম", ["anda"]),
    ("Chicken", "livestock", False, "मुर्गी", "कुखुरा", "মুরগি", ["poultry", "murgi", "kukhura"]),
    ("Goat", "livestock", False, "बकरी", "बाख्रा", "ছাগল", ["bakri", "khasi", "goat meat"]),
    ("Pig", "livestock", False, "सूअर", "सुँगुर", "শূকর", ["pork", "sungur"]),
    ("Honey", "livestock", False, "शहद", "मह", "মধু", ["shahad"]),
    ("Broom grass", "agroforestry", False, "झाड़ू घास", "अम्रिसो", "ফুলঝাড়ু", ["amliso", "amriso"]),
    ("Bamboo", "agroforestry", False, "बांस", "बाँस", "বাঁশ", ["bans"]),
    ("Chiraito", "agroforestry", False, "चिरायता", "चिराइतो", "চিরতা", ["chirata", "chirayita", "swertia"]),
]
