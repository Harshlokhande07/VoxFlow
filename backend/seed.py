"""Seed the database with sample college FAQ entries in English and Hindi."""

from app.database import Base, SessionLocal, engine
from app.models import KnowledgeCategory, KnowledgeEntry

CATEGORIES = [
    ("General", "Basic college information"),
    ("Admissions", "Admission process and eligibility"),
    ("Courses", "Available degree programs and departments"),
    ("Fees", "Tuition fees and scholarships"),
    ("Campus & Timings", "College timings, library, and hostel"),
    ("Placements", "Campus placements and internships"),
    ("Contact", "Address, phone, and email details"),
]

ENTRIES = [
    {
        "category": "General",
        "question": "What is the name of the college?",
        "answer_en": "Our college is Sunrise Institute of Technology.",
        "answer_hi": "हमारे कॉलेज का नाम सनराइज इंस्टीट्यूट ऑफ टेक्नोलॉजी है।",
        "keywords": "college name, institute name, sunrise, naam, college ka naam, कॉलेज का नाम",
    },
    {
        "category": "General",
        "question": "Where is the college located?",
        "answer_en": "The campus is located at Sector 12, Knowledge Park, Noida.",
        "answer_hi": "हमारा कैंपस सेक्टर 12, नॉलेज पार्क, नोएडा में स्थित है।",
        "keywords": "location, address, college campus, college location, college kahan, kahan sthit, kahan hai, address kya hai, पता, कॉलेज कहाँ, कहाँ स्थित",
    },
    {
        "category": "Courses",
        "question": "What courses are offered?",
        "answer_en": "We offer B.Tech in Computer Science and Electronics, BCA, and MBA.",
        "answer_hi": "हम कंप्यूटर साइंस और इलेक्ट्रॉनिक्स में बी.टेक, बीसीए और एमबीए कोर्स कराते हैं।",
        "keywords": "courses, available courses, courses offered, programs, degrees, branches, subjects, courses kya, कौन से कोर्स, कोर्स, पाठ्यक्रम",
    },
    {
        "category": "Admissions",
        "question": "What is the admission process?",
        "answer_en": "You can apply online through the college portal. Admissions are based on entrance test scores and merit.",
        "answer_hi": "आप कॉलेज पोर्टल से ऑनलाइन आवेदन कर सकते हैं। प्रवेश परीक्षा और मेरिट के आधार पर दाखिला होता है।",
        "keywords": "admission, apply, process, enroll, registration, dakhila, एडमिशन, प्रवेश",
    },
    {
        "category": "Admissions",
        "question": "What is the last date for admission?",
        "answer_en": "Applications for the current academic session close on July 31.",
        "answer_hi": "वर्तमान शैक्षणिक सत्र के लिए आवेदन की अंतिम तिथि 31 जुलाई है।",
        "keywords": "last date, deadline, admission date, kab tak, अंतिम तिथि, आखिरी तारीख",
    },
    {
        "category": "Admissions",
        "question": "What is the eligibility for B.Tech?",
        "answer_en": "Students need at least 60 percent in 12th standard with Physics, Chemistry, and Mathematics.",
        "answer_hi": "बी.टेक के लिए 12वीं में फिजिक्स, केमिस्ट्री और मैथ्स के साथ कम से कम 60 प्रतिशत अंक चाहिए।",
        "keywords": "eligibility, criteria, qualification, 12th marks, btech eligibility, योग्यता",
    },
    {
        "category": "Fees",
        "question": "What is the annual fee for B.Tech?",
        "answer_en": "The annual tuition fee for B.Tech is 1,20,000 rupees per year.",
        "answer_hi": "बी.टेक की वार्षिक ट्यूशन फीस 1,20,000 रुपये प्रति वर्ष है।",
        "keywords": "fees, fee, fee structure, tuition, btech fee, btech cost, cost, annual fee, kitni fees, shulk, फ़ीस, शुल्क",
    },
    {
        "category": "Fees",
        "question": "Are scholarships available?",
        "answer_en": "Yes, merit scholarships up to 50 percent are available for top entrance rankers.",
        "answer_hi": "हाँ, टॉप रैंक लाने वाले छात्रों को 50 प्रतिशत तक मेरिट स्कॉलरशिप मिलती है।",
        "keywords": "scholarship, financial aid, discount, fee waiver, छात्रवृत्ति",
    },
    {
        "category": "Campus & Timings",
        "question": "What are the college timings?",
        "answer_en": "College classes run Monday to Friday from 9 AM to 4:30 PM.",
        "answer_hi": "कॉलेज की कक्षाएं सोमवार से शुक्रवार सुबह 9 बजे से शाम 4:30 बजे तक चलती हैं।",
        "keywords": "timings, college hours, schedule, open time, close time, samay, समय",
    },
    {
        "category": "Campus & Timings",
        "question": "Is hostel facility available?",
        "answer_en": "Yes, separate boys and girls hostels with Wi-Fi and mess facilities are available on campus.",
        "answer_hi": "हाँ, कैंपस में लड़कों और लड़कियों के लिए वाई-फाई और मेस के साथ अलग हॉस्टल उपलब्ध हैं।",
        "keywords": "hostel, accommodation, room, mess, stay, हॉस्टल, आवास",
    },
    {
        "category": "Campus & Timings",
        "question": "What are the library timings?",
        "answer_en": "The central library is open from 8 AM to 8 PM on all working days.",
        "answer_hi": "सेंट्रल लाइब्रेरी सभी कार्यदिवसों में सुबह 8 बजे से रात 8 बजे तक खुली रहती है।",
        "keywords": "library, books, reading room, library timings, पुस्तकालय, लाइब्रेरी",
    },
    {
        "category": "Contact",
        "question": "How can I contact the college office?",
        "answer_en": "You can call our helpline at 0120-555-0199 or email admissions@sunrise.edu.",
        "answer_hi": "आप हमारी हेल्पलाइन 0120-555-0199 पर कॉल कर सकते हैं या admissions@sunrise.edu पर ईमेल कर सकते हैं।",
        "keywords": "contact, contact number, phone number, helpline, email, call, संपर्क, नंबर, फोन नंबर, ईमेल",
    },
    {
        "category": "General",
        "question": "Who is the principal of the college?",
        "answer_en": "Dr. Rajesh Sharma is the Principal of Sunrise Institute of Technology.",
        "answer_hi": "डॉ. राजेश शर्मा सनराइज इंस्टीट्यूट ऑफ टेक्नोलॉजी के प्रिंसिपल हैं।",
        "keywords": "principal, director, head of college, dean, principal name, प्रिंसिपल, डायरेक्टर",
    },
    {
        "category": "Admissions",
        "question": "What documents are required for admission?",
        "answer_en": "You need 10th and 12th mark sheets, transfer certificate, Aadhaar card, and four passport-size photos.",
        "answer_hi": "दाखिले के लिए 10वीं और 12वीं की मार्कशीट, ट्रांसफर सर्टिफिकेट, आधार कार्ड और चार पासपोर्ट साइज फोटो चाहिए।",
        "keywords": "documents, required documents, certificates, marksheet, aadhaar, kagaz, दस्तावेज, डॉक्यूमेंट",
    },
    {
        "category": "Fees",
        "question": "Can I pay fees in installments?",
        "answer_en": "Yes, tuition fees can be paid semester-wise in two installments per year.",
        "answer_hi": "हाँ, आप ट्यूशन फीस को साल में दो किस्तों में सेमेस्टर के हिसाब से जमा कर सकते हैं।",
        "keywords": "installment, installments, emi, fee payment, semester fee, kist, किस्त",
    },
    {
        "category": "Campus & Timings",
        "question": "Is transport or bus facility available?",
        "answer_en": "Yes, college buses cover all major routes across Noida, Greater Noida, and Delhi.",
        "answer_hi": "हाँ, कॉलेज की बसें नोएडा, ग्रेटर नोएडा और दिल्ली के सभी मुख्य रूट्स पर चलती हैं।",
        "keywords": "bus, transport, bus facility, conveyance, route, बस, ट्रांसपोर्ट",
    },
    {
        "category": "Campus & Timings",
        "question": "What is the minimum attendance requirement?",
        "answer_en": "Students must maintain at least 75 percent attendance in each semester.",
        "answer_hi": "हर सेमेस्टर में छात्रों की कम से कम 75 प्रतिशत उपस्थिति अनिवार्य है।",
        "keywords": "attendance, minimum attendance, 75 percent, attendance rule, उपस्थिति, अटेंडेंस",
    },
    {
        "category": "Campus & Timings",
        "question": "Does the campus have Wi-Fi and computer labs?",
        "answer_en": "Yes, the entire campus has high-speed Wi-Fi and modern air-conditioned computer labs.",
        "answer_hi": "हाँ, पूरे कैंपस में हाई-स्पीड वाई-फाई और आधुनिक एयर-कंडीशन्ड कंप्यूटर लैब हैं।",
        "keywords": "wifi, wi-fi, internet, computer lab, labs, facilities, वाईफाई, लैब",
    },
    {
        "category": "Placements",
        "question": "How are the college placements?",
        "answer_en": "Our placement rate is over 85 percent, with companies like TCS, Infosys, Wipro, and Accenture hiring on campus.",
        "answer_hi": "हमारा प्लेसमेंट रेट 85 प्रतिशत से अधिक है, और टीसीएस, इंफोसिस, विप्रो और एक्सेंचर जैसी कंपनियां कैंपस में आती हैं।",
        "keywords": "placement, placements, job, package, companies, internship, campus placement, नौकरी, प्लेसमेंट",
    },
]


def run_seed() -> None:
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        cat_map: dict[str, KnowledgeCategory] = {}
        for name, desc in CATEGORIES:
            existing = (
                db.query(KnowledgeCategory)
                .filter(KnowledgeCategory.category_name == name)
                .first()
            )
            if not existing:
                existing = KnowledgeCategory(category_name=name, description=desc)
                db.add(existing)
                db.flush()
            cat_map[name] = existing

        added = 0
        for item in ENTRIES:
            exists = (
                db.query(KnowledgeEntry)
                .filter(KnowledgeEntry.question == item["question"])
                .first()
            )
            if exists:
                continue
            category = cat_map[item["category"]]
            entry = KnowledgeEntry(
                category_id=category.id,
                question=item["question"],
                answer_en=item["answer_en"],
                answer_hi=item["answer_hi"],
                keywords=item["keywords"],
                status="active",
            )
            db.add(entry)
            added += 1

        db.commit()
        print(f"[Seed] Done. Added {added} new knowledge entries.")
    finally:
        db.close()


if __name__ == "__main__":
    run_seed()
