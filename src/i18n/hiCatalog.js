/**
 * The Hindi of texts that come from the database: health needs, concerns and medicines, and the names of the states.
 * The English is written here exactly as it is saved, but with single spaces and without line breaks.
 * A medicine that is new or was changed shows in English until its texts are added here.
 */
const HEALTH_NEEDS = {
  Wellness: 'संपूर्ण स्वास्थ्य',
  Supplements: 'सप्लीमेंट',
  'Dietary Supplements': 'आहार सप्लीमेंट',
  'Digestive Health': 'पाचन',
  Skincare: 'त्वचा की देखभाल',
  Beauty: 'सौंदर्य',
  Haircare: 'बालों की देखभाल',
  'Hair Care': 'बालों की देखभाल',
  Immunity: 'रोग प्रतिरोधक क्षमता',
  'Immunity Boosters': 'रोग प्रतिरोधक क्षमता',
  'Family Health': 'परिवार का स्वास्थ्य',
  'Men Health': 'पुरुषों का स्वास्थ्य',
  'Pain Relief': 'दर्द से राहत',
  'Diabetes Care': 'डायबिटीज़ की देखभाल',
  Juices: 'जूस',
  'Bath & Body': 'स्नान और शरीर',
  Tea: 'चाय',
  'Brain Health': 'दिमाग का स्वास्थ्य',
  'Weight Loss': 'वज़न घटाना',
  'Oral Care': 'दाँतों की देखभाल',
  'Dark Spots & Pigmentation': 'दाग-धब्बे और झाइयाँ',
};

const CONCERNS = {
  Stress: 'तनाव',
  Fatigue: 'थकान',
  Insomnia: 'नींद न आना',
  Constipation: 'कब्ज़',
  Indigestion: 'बदहज़मी',
  Detox: 'शरीर की सफ़ाई',
  Acne: 'मुहाँसे',
  'Oily Skin': 'तैलीय त्वचा',
  Blemishes: 'दाग',
  'Dry Skin': 'रूखी त्वचा',
  Sunburn: 'धूप से झुलसी त्वचा',
  'Hair Fall': 'बाल झड़ना',
  'Hair Loss': 'बाल झड़ना',
  'Dry Hair': 'रूखे बाल',
  'Cold & Cough': 'सर्दी-खाँसी',
  'Respiratory Health': 'साँस का स्वास्थ्य',
  'Weak Immunity': 'कमज़ोर रोग प्रतिरोधक क्षमता',
  'Low Immunity': 'कम रोग प्रतिरोधक क्षमता',
  'General Weakness': 'कमज़ोरी',
  Dandruff: 'रूसी',
  'Grey Hair': 'सफ़ेद बाल',
  'Joint Pain': 'जोड़ों का दर्द',
  Inflammation: 'सूजन',
  'Back Pain': 'पीठ दर्द',
  Arthritis: 'गठिया',
  'Low Energy': 'ऊर्जा की कमी',
  Stamina: 'दमखम',
  Vitality: 'स्फूर्ति',
  'Dull Skin': 'बेजान त्वचा',
  Pigmentation: 'झाइयाँ',
  'Dark Spots': 'काले धब्बे',
  Dryness: 'रूखापन',
  'Body Odor': 'शरीर की दुर्गंध',
  Aging: 'बढ़ती उम्र का असर',
  'Open Pores': 'खुले रोमछिद्र',
  'Weight Gain': 'वज़न बढ़ना',
  'Slow Metabolism': 'धीमा मेटाबॉलिज़्म',
  'Memory Loss': 'याददाश्त की कमी',
  Focus: 'एकाग्रता',
  Diabetes: 'डायबिटीज़',
  'Blood Sugar': 'ब्लड शुगर',
};

const STATES = {
  'Andaman and Nicobar Islands': 'अंडमान और निकोबार द्वीप समूह',
  'Andhra Pradesh': 'आंध्र प्रदेश',
  'Arunachal Pradesh': 'अरुणाचल प्रदेश',
  Assam: 'असम',
  Bihar: 'बिहार',
  Chandigarh: 'चंडीगढ़',
  Chhattisgarh: 'छत्तीसगढ़',
  'Dadra and Nagar Haveli and Daman and Diu': 'दादरा और नगर हवेली और दमन और दीव',
  Delhi: 'दिल्ली',
  Goa: 'गोवा',
  Gujarat: 'गुजरात',
  Haryana: 'हरियाणा',
  'Himachal Pradesh': 'हिमाचल प्रदेश',
  'Jammu and Kashmir': 'जम्मू और कश्मीर',
  Jharkhand: 'झारखंड',
  Karnataka: 'कर्नाटक',
  Kerala: 'केरल',
  Ladakh: 'लद्दाख',
  Lakshadweep: 'लक्षद्वीप',
  'Madhya Pradesh': 'मध्य प्रदेश',
  Maharashtra: 'महाराष्ट्र',
  Manipur: 'मणिपुर',
  Meghalaya: 'मेघालय',
  Mizoram: 'मिज़ोरम',
  Nagaland: 'नागालैंड',
  Odisha: 'ओडिशा',
  Puducherry: 'पुदुचेरी',
  Punjab: 'पंजाब',
  Rajasthan: 'राजस्थान',
  Sikkim: 'सिक्किम',
  'Tamil Nadu': 'तमिलनाडु',
  Telangana: 'तेलंगाना',
  Tripura: 'त्रिपुरा',
  'Uttar Pradesh': 'उत्तर प्रदेश',
  Uttarakhand: 'उत्तराखंड',
  'West Bengal': 'पश्चिम बंगाल',
};

const ORTHOMAL_OIL = {
  'Orthomal oil': 'ऑर्थोमल तेल',
  'A premium Ayurvedic therapeutic oil formulated to rejuvenate the body and support long-term musculoskeletal wellness.':
    'शरीर में नई ताज़गी लाने और मांसपेशियों व हड्डियों के लंबे समय के स्वास्थ्य के लिए बना उत्तम आयुर्वेदिक तेल।',
  'Experience the healing power of Orthomal Oil. A premium Ayurvedic blend designed to soothe joints, relieve muscle tension, and promote general body wellness.':
    'ऑर्थोमल तेल का असर महसूस करें। यह उत्तम आयुर्वेदिक मिश्रण जोड़ों को आराम देने, मांसपेशियों का तनाव कम करने और पूरे शरीर के स्वास्थ्य के लिए बनाया गया है।',
  'Orthomal Oil is a meticulously crafted Ayurvedic blend designed to restore vitality and soothe the body through the ancient art of Abhyanga. Infused with potent therapeutic herbs, this premium oil penetrates deep into the tissues to alleviate daily discomfort and promote holistic well-being for a balanced lifestyle.':
    'ऑर्थोमल तेल बड़े ध्यान से तैयार किया गया आयुर्वेदिक मिश्रण है, जो अभ्यंग (तेल मालिश) की प्राचीन कला से शरीर को स्फूर्ति और आराम देता है। असरदार जड़ी-बूटियों वाला यह उत्तम तेल गहराई तक पहुँचकर रोज़ की तकलीफ़ कम करता है और संतुलित जीवन के लिए पूरे स्वास्थ्य में मदद करता है।',
  'Relieves muscle stiffness and chronic joint discomfort': 'मांसपेशियों की अकड़न और जोड़ों की पुरानी तकलीफ़ में राहत देता है',
  'Enhances systemic blood circulation and energy flow': 'शरीर में खून का संचार और ऊर्जा का प्रवाह बेहतर करता है',
  'Promotes deep relaxation and neuromuscular stress relief': 'गहरा आराम देता है और नसों व मांसपेशियों का तनाव कम करता है',
  'Supports overall mobility and physical flexibility': 'चलने-फिरने और शरीर के लचीलेपन में मदद करता है',
  'Warm a small amount of oil and gently massage onto the affected area or the entire body in circular motions until fully absorbed; use twice daily for best results.':
    'थोड़ा तेल गुनगुना करें और दर्द वाली जगह या पूरे शरीर पर गोल-गोल घुमाते हुए हल्के हाथ से तब तक मालिश करें, जब तक तेल पूरी तरह समा न जाए। बेहतर नतीजे के लिए दिन में दो बार इस्तेमाल करें।',
  'Mahanarayan Taila': 'महानारायण तैल',
  Ashwagandha: 'अश्वगंधा',
  Shallaki: 'शल्लकी',
  'Eucalyptus Oil': 'नीलगिरी का तेल',
  'Dhanwantaram Taila': 'धान्वन्तरम तैल',
  'Hand-crafted using traditional cold-pressed extraction methods': 'पारंपरिक कोल्ड-प्रेस तरीके से हाथ से तैयार',
  '100% natural, paraben-free, and chemical-free formulation': '100% प्राकृतिक, बिना पैराबेन और बिना केमिकल',
  'Fast-absorbing, non-greasy texture for daily application': 'जल्दी समाने वाला, बिना चिपचिपाहट, रोज़ लगाने के लिए',
  'Ethically sourced Himalayan botanicals for maximum potency': 'पूरे असर के लिए ज़िम्मेदारी से जुटाई गई हिमालय की जड़ी-बूटियाँ',
};

const SOFTFLORA_POWDER = {
  'Saftflora powder': 'सॉफ्टफ्लोरा पाउडर',
  'Softflora Powder is a digestive health supplement that reduces intestinal inflammation, eases bowel movements, and helps regulate digestive health. Softflora Powder is a natural supplement that supports digestive health by reducing intestinal inflammation and promoting regular bowel movements. It is a blend of herbs that work together to ease digestive troubles and keep the digestive system healthy. With its carminative and laxative properties, Softflora Powder can help alleviate symptoms of bloating and discomfort.':
    'सॉफ्टफ्लोरा पाउडर पाचन के लिए एक सप्लीमेंट है, जो आँतों की सूजन कम करता है, मल त्याग आसान बनाता है और पाचन को ठीक रखने में मदद करता है। यह ऐसी जड़ी-बूटियों का प्राकृतिक मिश्रण है, जो मिलकर पाचन की परेशानियाँ कम करती हैं और पाचन तंत्र को स्वस्थ रखती हैं। गैस कम करने और पेट साफ़ करने के गुणों से यह पेट फूलने और बेचैनी में राहत दे सकता है।',
  'Softflora Powder is a digestive health supplement that reduces intestinal inflammation, eases bowel movements, and helps regulate digestive health.':
    'सॉफ्टफ्लोरा पाउडर पाचन के लिए एक सप्लीमेंट है, जो आँतों की सूजन कम करता है, मल त्याग आसान बनाता है और पाचन को ठीक रखने में मदद करता है।',
  'Take two teaspoonfuls twice daily with warm water or as directed by a healthcare professional.':
    'दो छोटे चम्मच दिन में दो बार गुनगुने पानी के साथ लें, या डॉक्टर की सलाह के अनुसार।',
  'Senna,Bilva,Nishoth,Ajwain': 'सनाय, बेल, निशोथ, अजवाइन',
  'Amalki,Behada,Haritaki,Sonth,': 'आँवला, बहेड़ा, हरीतकी, सोंठ',
  'Mulethi,Saunf,Sajji Khar,Amaltas,': 'मुलेठी, सौंफ, सज्जी खार, अमलतास',
  'Indrayan Mool,Kala Namak,Sendha Namak,': 'इंद्रायण मूल, काला नमक, सेंधा नमक',
};

const AMRUT_TULSI_SYRUP = {
  'Amrut Tulsi Cough Syrup': 'अमृत तुलसी कफ़ सिरप',
  'A premium Ayurvedic elixir crafted with pure Tulsi to soothe coughs and support respiratory wellness naturally.':
    'शुद्ध तुलसी से बना उत्तम आयुर्वेदिक सिरप, जो खाँसी में आराम देता है और साँस के स्वास्थ्य में प्राकृतिक मदद करता है।',
  'Soothe your throat with Amrut Tulsi Cough Syrup. A premium Ayurvedic blend for fast-acting, non-drowsy relief from cough and respiratory discomfort.':
    'अमृत तुलसी कफ़ सिरप से अपने गले को आराम दें। यह उत्तम आयुर्वेदिक मिश्रण खाँसी और साँस की तकलीफ़ में जल्दी राहत देता है, और इससे नींद नहीं आती।',
  "Experience the profound healing power of nature with Amrut Tulsi Cough Syrup, a premium blend of sacred herbs designed to soothe your respiratory system. Crafted using time-honored Ayurvedic principles, this potent elixir provides fast-acting relief while strengthening your body's natural defenses against seasonal ailments.":
    'अमृत तुलसी कफ़ सिरप के साथ प्रकृति का गहरा असर महसूस करें। पवित्र जड़ी-बूटियों का यह उत्तम मिश्रण आपके श्वसन तंत्र को आराम देने के लिए बना है। आयुर्वेद के पुराने सिद्धांतों पर तैयार यह असरदार सिरप जल्दी राहत देता है और मौसमी बीमारियों से लड़ने की शरीर की प्राकृतिक ताकत बढ़ाता है।',
  'Provides rapid relief from dry and wet coughs': 'सूखी और बलगम वाली खाँसी में जल्दी राहत देता है',
  'Soothes throat irritation and inflammation': 'गले की खराश और सूजन में आराम देता है',
  'Boosts overall respiratory immunity': 'श्वसन तंत्र की रोग प्रतिरोधक क्षमता बढ़ाता है',
  'Clears bronchial congestion naturally': 'साँस की नलियों की जकड़न प्राकृतिक रूप से खोलता है',
  'Take 1-2 teaspoons twice a day or as directed by an Ayurvedic physician.':
    '1-2 छोटे चम्मच दिन में दो बार लें, या आयुर्वेदिक चिकित्सक की सलाह के अनुसार।',
  Tulsi: 'तुलसी',
  Mulethi: 'मुलेठी',
  Vasaka: 'वासा (अडूसा)',
  Sunthi: 'सोंठ',
  Kantakari: 'कंटकारी',
  'Non-drowsy, 100% natural formula': '100% प्राकृतिक, नींद नहीं लाता',
  'Potent concentration of Holy Basil (Tulsi)': 'तुलसी की भरपूर मात्रा',
  'Free from artificial colors and preservatives': 'बिना नकली रंग और प्रिज़र्वेटिव',
  'Clinically inspired Ayurvedic wisdom': 'चिकित्सा से प्रेरित आयुर्वेदिक ज्ञान',
};

const TRIPHALA_CHURNA = {
  'Zandu Triphala churna': 'झंडु त्रिफला चूर्ण',
  'A premium Ayurvedic detox formula crafted with three potent superfruits to support digestive health and overall wellness.':
    'पाचन और पूरे स्वास्थ्य के लिए तीन गुणकारी फलों से बना उत्तम आयुर्वेदिक मिश्रण, जो शरीर की सफ़ाई में मदद करता है।',
  'Shop Zandu Triphala Churna for natural digestive support and detoxification. A premium Ayurvedic blend of three herbs for gut health and overall vitality.':
    'पाचन में प्राकृतिक मदद और शरीर की सफ़ाई के लिए झंडु त्रिफला चूर्ण। पेट के स्वास्थ्य और स्फूर्ति के लिए तीन जड़ी-बूटियों का उत्तम आयुर्वेदिक मिश्रण।',
  'Experience the ancient wisdom of Ayurveda with Zandu Triphala Churna, a premium blend of three potent superfruits meticulously crafted to restore your body’s natural balance. This time-honored formula gently detoxifies the digestive system while rejuvenating your overall vitality for a holistically healthier lifestyle.':
    'झंडु त्रिफला चूर्ण के साथ आयुर्वेद का प्राचीन ज्ञान अपनाएँ। तीन गुणकारी फलों का यह उत्तम मिश्रण शरीर का प्राकृतिक संतुलन लौटाने के लिए ध्यान से तैयार किया गया है। यह बरसों पुराना नुस्खा पाचन तंत्र की हल्के से सफ़ाई करता है और स्फूर्ति लौटाकर स्वस्थ जीवन में मदद करता है।',
  'Supports Healthy Digestion and Bowel Regularity': 'अच्छे पाचन और नियमित पेट साफ़ होने में मदद करता है',
  'Natural Internal Cleansing and Detoxification': 'शरीर की अंदर से प्राकृतिक सफ़ाई करता है',
  'Rich Source of Vitamin C and Antioxidants': 'विटामिन C और एंटीऑक्सीडेंट से भरपूर',
  'Promotes Enhanced Nutrient Absorption': 'पोषक तत्वों को बेहतर सोखने में मदद करता है',
  'Mix 1-2 teaspoons of Churna in a glass of lukewarm water and consume before bedtime or as directed by a physician.':
    '1-2 छोटे चम्मच चूर्ण एक गिलास गुनगुने पानी में मिलाकर सोने से पहले लें, या चिकित्सक की सलाह के अनुसार।',
  'Amalaki (Indian Gooseberry)': 'आमलकी (आँवला)',
  'Bibhitaki (Bahera)': 'विभीतकी (बहेड़ा)',
  'Haritaki (Chebulic Myrobalan)': 'हरीतकी (हरड़)',
  'Pure and Authentic Ayurvedic Formulation': 'शुद्ध और असली आयुर्वेदिक नुस्खा',
  'No Added Preservatives or Artificial Chemicals': 'बिना प्रिज़र्वेटिव और नकली केमिकल',
  'Sustainably Sourced Natural Ingredients': 'ज़िम्मेदारी से जुटाई गई प्राकृतिक सामग्री',
  'Fine Graded Powder for Maximum Absorption': 'बेहतर असर के लिए बारीक पिसा चूर्ण',
};

const IKON_AMRUT_TULSI = {
  'ikon Amrut Tulsi': 'आइकॉन अमृत तुलसी',
  'A premium Ayurvedic blend of Amrut Tulsi designed to strengthen immunity and support optimal respiratory health.':
    'रोग प्रतिरोधक क्षमता मज़बूत करने और साँस के अच्छे स्वास्थ्य के लिए बना अमृत तुलसी का उत्तम आयुर्वेदिक मिश्रण।',
  'Boost your immunity and respiratory health with ikon Amrut Tulsi. A premium, natural Ayurvedic blend for total wellness. Experience pure healing today.':
    'आइकॉन अमृत तुलसी से अपनी रोग प्रतिरोधक क्षमता और साँस का स्वास्थ्य बढ़ाएँ। संपूर्ण स्वास्थ्य के लिए उत्तम, प्राकृतिक आयुर्वेदिक मिश्रण।',
  'Elevate your daily wellness ritual with ikon Amrut Tulsi, a potent elixir crafted from the purest Holy Basil. This premium Ayurvedic blend synergizes ancient wisdom with modern purity to fortify your natural defenses and soothe your respiratory system':
    'शुद्ध तुलसी से बने असरदार आइकॉन अमृत तुलसी को अपनी रोज़ की सेहत का हिस्सा बनाएँ। यह उत्तम आयुर्वेदिक मिश्रण प्राचीन ज्ञान और आज की शुद्धता को मिलाकर शरीर की प्राकृतिक सुरक्षा मज़बूत करता है और श्वसन तंत्र को आराम देता है।',
  "Strengthens the body's natural immune response": 'शरीर की प्राकृतिक रोग प्रतिरोधक क्षमता मज़बूत करता है',
  'Supports clear and healthy respiration': 'साफ़ और स्वस्थ साँस लेने में मदद करता है',
  'Helps combat seasonal allergies': 'मौसमी एलर्जी से लड़ने में मदद करता है',
  'Reduces oxidative stress in the body': 'शरीर में ऑक्सीडेटिव तनाव कम करता है',
  'Mix 1-2 teaspoons in warm water or tea twice daily, or as directed by a healthcare professional.':
    '1-2 छोटे चम्मच गुनगुने पानी या चाय में मिलाकर दिन में दो बार लें, या डॉक्टर की सलाह के अनुसार।',
  'Holy Basil (Tulsi)': 'तुलसी',
  Ginger: 'अदरक',
  'Mulethi (Licorice)': 'मुलेठी',
  'Black Pepper': 'काली मिर्च',
  Cinnamon: 'दालचीनी',
  '100% Pure Ayurvedic Extracts': '100% शुद्ध आयुर्वेदिक अर्क',
  'Sustainably Sourced Ingredients': 'ज़िम्मेदारी से जुटाई गई सामग्री',
  'Free from Synthetic Preservatives': 'बिना नकली प्रिज़र्वेटिव',
  'Potent Antioxidant Properties': 'असरदार एंटीऑक्सीडेंट गुण',
};

const VASANT_KUSUMAKAR = {
  'Dhootapapeshwar Vasant Kusumakar Ras': 'धूतपापेश्वर वसंत कुसुमाकर रस',
  'Dhootapapeshwar Vasant Kusumakar Ras is an Ayurvedic herbal-mineral formulation primarily used as an anti-hyperglycemic agent to manage Diabetes Mellitus (Madhumeha) and its complications. It is renowned for its ability to normalize and stabilize blood glucose levels without causing hypoglycemia, while also acting as a potent rejuvenator (Rasayana) and aphrodisiac (Vajikarana).':
    'धूतपापेश्वर वसंत कुसुमाकर रस जड़ी-बूटियों और खनिजों से बनी आयुर्वेदिक दवा है। इसका मुख्य उपयोग मधुमेह (डायबिटीज़) और उससे जुड़ी समस्याओं को सँभालने के लिए बढ़ी हुई शुगर कम करने में होता है। यह ब्लड शुगर को बहुत ज़्यादा गिराए बिना सामान्य और स्थिर रखने के लिए जानी जाती है, और साथ ही असरदार रसायन (नई शक्ति देने वाली) और वाजीकरण औषधि का काम भी करती है।',
  'The standard adult dose is 1 to 2 tablets (125 mg each) taken once or twice daily, typically with honey, milk, or warm water.':
    'वयस्कों के लिए सामान्य खुराक 1 से 2 गोली (हर गोली 125 mg) है, दिन में एक या दो बार, आमतौर पर शहद, दूध या गुनगुने पानी के साथ।',
  'Swarna Bhasma': 'स्वर्ण भस्म',
  'Roupya Bhasma': 'रौप्य भस्म',
  'Vanga Bhasma': 'वंग भस्म',
  'Naga Bhasma': 'नाग भस्म',
  'Kantaloha Bhasma': 'कांतलौह भस्म',
  'Abhraka Bhasma': 'अभ्रक भस्म',
  'Pravala Bhasma': 'प्रवाल भस्म',
  'Mouktik Bhasma': 'मौक्तिक भस्म',
  Rasasindoor: 'रससिंदूर',
};

const NASAL_SPRAY = {
  'ZANDU NASAL SPRAY': 'झंडु नेज़ल स्प्रे',
  'Dr., to relieve congestion due to rhinitis, sinusitis and rhinosinusitis please prescribe Zandu nasal spray, which is safe and effective option to relieve nasal congestion .':
    'राइनाइटिस, साइनसाइटिस और राइनोसाइनसाइटिस से बंद हुई नाक खोलने के लिए झंडु नेज़ल स्प्रे एक सुरक्षित और असरदार विकल्प है।',
  'Zandu nasal spray comes with the goodness of three time tested oils Shadbindu oil relieves symptoms of rhinitis and relieve headache Anu taila in Zandu nasal spray help treat nasal infections and almond oil in Zandu, nasal spray helps to ease nasal irritation and congestion. Zandu nasal spray is non-habit forming and is easy to use and easy to carry.':
    'झंडु नेज़ल स्प्रे में बरसों से आज़माए हुए तीन तेलों के गुण हैं। षड्बिंदु तेल राइनाइटिस के लक्षणों और सिरदर्द में राहत देता है, अणु तैल नाक के संक्रमण के इलाज में मदद करता है, और बादाम का तेल नाक की जलन और जकड़न कम करता है। इसकी आदत नहीं पड़ती, और इसे इस्तेमाल करना और साथ रखना आसान है।',
  'Zandu nasal spray help treat nasal infections and almond oil in Zandu, nasal spray helps to ease nasal':
    'झंडु नेज़ल स्प्रे नाक के संक्रमण के इलाज में मदद करता है, और इसमें मौजूद बादाम का तेल',
  'irritation and congestion.': 'नाक की जलन और जकड़न कम करने में मदद करता है।',
  'Zandu nasal spray is non-habit forming and is easy to use and easy to carry.':
    'इसकी आदत नहीं पड़ती, और इसे इस्तेमाल करना और साथ रखना आसान है।',
  'Zandu nasal spray is to be recommended as 1-2 doses in each nostril twice daily': 'दिन में दो बार, हर नथुने में 1-2 बार स्प्रे करें।',
  'Shadbindu Taila (AFI-I)': 'षड्बिंदु तैल (AFI-I)',
  'Anu Taila (AFI-I)': 'अणु तैल (AFI-I)',
  'Almond oil (Prunus amygdalus)': 'बादाम का तेल (Prunus amygdalus)',
};

const ZANOSTO_TABLET = {
  'Zandu Zanasto Tablet': 'झंडु ज़ानोस्टो टैबलेट',
  'Zandu Zanosto Tablet is an Ayurvedic herbal supplement specially formulated to support bone health, primarily targeting conditions like osteoporosis. It is enriched with powerful herbs and minerals, including Fenugreek, Veldt Grape, Ashwagandha, and Muktashukti Bhasma, which work together to strengthen bones, improve collagen formation, and reduce bone resorption. This natural remedy is designed for both men and women seeking to enhance bone strength and prevent bone loss.':
    'झंडु ज़ानोस्टो टैबलेट हड्डियों के स्वास्थ्य के लिए खास तौर पर बना आयुर्वेदिक सप्लीमेंट है, मुख्य रूप से ऑस्टियोपोरोसिस जैसी समस्याओं के लिए। इसमें मेथी, अस्थिसंहृत (हड़जोड़), अश्वगंधा और मुक्ताशुक्ति भस्म जैसी असरदार जड़ी-बूटियाँ और खनिज हैं, जो मिलकर हड्डियाँ मज़बूत करने, कोलेजन बनने में मदद करने और हड्डियों का क्षय कम करने का काम करते हैं। यह प्राकृतिक दवा उन पुरुषों और महिलाओं के लिए है, जो हड्डियों की मज़बूती बढ़ाना और उनका कमज़ोर होना रोकना चाहते हैं।',
  'Methi (Fenugreek seeds)': 'मेथी के दाने',
  'Asthisamhrta (Veldt grape)': 'अस्थिसंहृत (हड़जोड़)',
  'Muktashukti Bhasma': 'मुक्ताशुक्ति भस्म',
  'Jatiphal Ras': 'जातीफल रस',
};

export default {
  ...HEALTH_NEEDS,
  ...CONCERNS,
  ...STATES,
  ...ORTHOMAL_OIL,
  ...SOFTFLORA_POWDER,
  ...AMRUT_TULSI_SYRUP,
  ...TRIPHALA_CHURNA,
  ...IKON_AMRUT_TULSI,
  ...VASANT_KUSUMAKAR,
  ...NASAL_SPRAY,
  ...ZANOSTO_TABLET,
};
