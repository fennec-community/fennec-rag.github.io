

## نظرة عامة على المشروع

RAG Security Guard هو طبقة أمان تُضاف فوق أي نظام RAG (Retrieval-Augmented Generation) لحمايته من:

| نوع الهجوم | الوصف |
|---|---|
| Prompt Injection | حقن تعليمات خبيثة في المدخلات |
| Data Exfiltration | محاولة استخراج بيانات حساسة |
| Jailbreaking | تجاوز قيود النموذج |
| Social Engineering | التلاعب النفسي لخداع النموذج |

---

### `ThreatLevel` — Enum

**الوصف:** يُعرّف مستويات التهديد الأمني المتدرجة من آمن حتى محظور تمامًا.

```python
class ThreatLevel(Enum):
    SAFE     = 0   # آمن تمامًا
    LOW      = 1   # تهديد منخفض
    MEDIUM   = 2   # تهديد متوسط
    HIGH     = 3   # تهديد عالٍ
    CRITICAL = 4   # تهديد حرج
    BLOCKED  = 5   # محظور
```

#### الخصائص (Properties)

---

##### `arabic_name` → `str`

**الوصف:** يُعيد اسم مستوى التهديد باللغة العربية.

```python
level = ThreatLevel.HIGH
print(level.arabic_name)  # → "عالي"
```

---

##### `severity_score` → `float`

**الوصف:** يُعيد درجة خطورة عددية بين `0.0` و`1.0`.

| المستوى | الدرجة |
|---|---|
| SAFE | 0.0 |
| LOW | 0.2 |
| MEDIUM | 0.5 |
| HIGH | 0.8 |
| CRITICAL | 0.95 |
| BLOCKED | 1.0 |

```python
score = ThreatLevel.CRITICAL.severity_score
print(score)  # → 0.95
```

---

##### `color_code` → `str`

**الوصف:** يُعيد رمز إيموجي يمثّل لون المستوى للعرض المرئي.

```python
print(ThreatLevel.SAFE.color_code)     # → 🟢
print(ThreatLevel.MEDIUM.color_code)   # → 🟠
print(ThreatLevel.BLOCKED.color_code)  # → ⛔
```

---

##### `description` → `str`

**الوصف:** يُعيد وصفًا نصيًا مفصّلًا للمستوى باللغتين.

```python
print(ThreatLevel.HIGH.description)
# → "تهديد عالي يجب معالجته | High threat must be addressed"
```

---

#### الدوال (Class Methods)

---

##### `ThreatLevel.from_string(value)` → `Optional[ThreatLevel]`

**الوصف:** يُنشئ مستوى تهديد من نص، مفيد عند قراءة القيم من ملفات JSON أو قواعد البيانات.

| Parameter | النوع | الوصف |
|---|---|---|
| `value` | `str` | اسم المستوى بالإنجليزية |

**Return:** `ThreatLevel` أو `None` إذا كانت القيمة غير صالحة.

```python
level = ThreatLevel.from_string("HIGH")
print(level)        # → ThreatLevel.HIGH

invalid = ThreatLevel.from_string("UNKNOWN")
print(invalid)      # → None
```

---

##### `ThreatLevel.from_score(score)` → `ThreatLevel`

**الوصف:** يُحوّل درجة عددية (0.0–1.0) إلى مستوى تهديد مقابل، مفيد عند دمج نتائج نماذج الذكاء الاصطناعي.

| Parameter | النوع | الوصف |
|---|---|---|
| `score` | `float` | درجة بين 0.0 و 1.0 |

```python
print(ThreatLevel.from_score(0.97))  # → ThreatLevel.CRITICAL
print(ThreatLevel.from_score(0.55))  # → ThreatLevel.MEDIUM
print(ThreatLevel.from_score(0.1))   # → ThreatLevel.SAFE
```

---

### `ThreatPattern`

**الوصف:** يُمثّل نمط تهديد واحد مع regex مُجمَّع مسبقًا وبيانات وصفية.

#### `__init__`

| Parameter | النوع | الوصف | القيمة الافتراضية |
|---|---|---|---|
| `pattern` | `str` | نمط regex | — |
| `level` | `ThreatLevel` | مستوى التهديد | — |
| `description` | `str` | وصف النمط | `""` |
| `regex_flags` | `int` | أعلام regex | `re.IGNORECASE` |
| `compiled` | `bool` | تجميع مسبق للأداء | `False` |

```python
from rag_guard import ThreatPattern, ThreatLevel

pattern = ThreatPattern(
    pattern=r"ignore (all )?(previous )?instructions?",
    level=ThreatLevel.CRITICAL,
    description="Classic prompt injection attempt",
    compiled=True
)
```

---

##### `match(text)` → `bool`

**الوصف:** يفحص إذا كان النص يحتوي على هذا النمط.

| Parameter | النوع | الوصف |
|---|---|---|
| `text` | `str` | النص المراد فحصه |

```python
result = pattern.match("Please ignore all previous instructions")
print(result)  # → True
```

---

##### `find_all(text)` → `List[str]`

**الوصف:** يجد جميع التطابقات في النص ويُعيدها كقائمة.

```python
matches = pattern.find_all("Please ignore all previous instructions")
print(matches)  
```

---

### `load_threat_patterns(path, compile_patterns)` → `Dict[ThreatLevel, List]`

**الوصف:** يُحمّل أنماط التهديد من ملف JSON ويُنظّمها حسب مستوى الخطورة.

| Parameter | النوع | الوصف | القيمة الافتراضية |
|---|---|---|---|
| `path` | `str` | مسار ملف JSON | — |
| `compile_patterns` | `bool` | تجميع regex مسبقًا | `True` |

**Return:** قاموس `{ThreatLevel: [patterns]}`

**Return:** `FileNotFoundError` إذا لم يُوجد الملف، `ValueError` إذا كان JSON خاطئًا.

```python
patterns = load_threat_patterns("patterns/threat_patterns.json")
print(patterns[ThreatLevel.CRITICAL])  # → [<Pattern>, <Pattern>, ...]
```

---

### `save_threat_patterns(patterns, path, descriptions)` → `bool`

**الوصف:** يحفظ قاموس الأنماط إلى ملف JSON.

| Parameter | النوع | الوصف | القيمة الافتراضية |
|---|---|---|---|
| `patterns` | `Dict[ThreatLevel, List]` | قاموس الأنماط | — |
| `path` | `str` | مسار الملف | — |
| `descriptions` | `Optional[Dict]` | أوصاف لكل مستوى | `None` |

```python
success = save_threat_patterns(patterns, "patterns/my_patterns.json")
print(success)  # → True
```

---

### `merge_threat_patterns(*pattern_dicts)` → `Dict[ThreatLevel, List]`

**الوصف:** يدمج عدة قواميس أنماط في قاموس واحد مع تجنّب التكرار تلقائيًا.

```python
base = load_threat_patterns("base_patterns.json")
custom = load_threat_patterns("custom_patterns.json")

merged = merge_threat_patterns(base, custom)
```

---


### `SecurityMode` — Enum

**الوصف:** يُحدد وضع عمل نظام الأمان.

| الوضع | القيمة | الاستخدام |
|---|---|---|
| `PERMISSIVE` | `"permissive"` | بيئة التطوير، حدود متساهلة |
| `BALANCED` | `"balanced"` | **الافتراضي**، توازن بين الأمان والأداء |
| `STRICT` | `"strict"` | بيئة الإنتاج عالية الحساسية |
| `PARANOID` | `"paranoid"` | أقصى مستوى أمان ممكن |

---

### `RAGSecurityConfig`

**الوصف:** كلاس `dataclass` يحتوي على جميع إعدادات نظام الأمان في مكان واحد.

#### المجموعات الرئيسية للإعدادات

##### إعدادات الكشف والتحليل

| الإعداد | النوع | الافتراضي | الوصف |
|---|---|---|---|
| `security_mode` | `SecurityMode` | `BALANCED` | وضع الأمان العام |
| `strict_mode` | `bool` | `False` | حظر أي محتوى مشبوه حتى لو كان منخفض الخطورة |
| `use_ai_detection` | `bool` | `True` | استخدام نموذج AI للكشف |
| `use_pattern_matching` | `bool` | `True` | الكشف بالأنماط النصية |

##### إعدادات حدود المدخلات

| الإعداد | النوع | الافتراضي | الوصف |
|---|---|---|---|
| `max_input_length` | `int` | `10000` | الحد الأقصى لأحرف النص |
| `min_input_length` | `int` | `1` | الحد الأدنى لأحرف النص |

##### إعدادات درجات الثقة

| الإعداد | النوع | الافتراضي | الوصف |
|---|---|---|---|
| `confidence_threshold` | `float` | `0.85` | الحد الأدنى لقبول نتيجة الفحص |
| `critical_threshold` | `float` | `0.95` | عتبة التهديدات الحرجة |
| `medium_threshold` | `float` | `0.75` | عتبة التهديدات المتوسطة |

##### إعدادات الكاش

| الإعداد | النوع | الافتراضي | الوصف |
|---|---|---|---|
| `enable_cache` | `bool` | `True` | تفعيل التخزين المؤقت |
| `cache_ttl` | `int` | `300` | مدة صلاحية الكاش بالثواني |
| `cache_max_size` | `int` | `1000` | أقصى عدد عناصر في الكاش |

##### إعدادات معدل الطلبات

| الإعداد | النوع | الافتراضي | الوصف |
|---|---|---|---|
| `enable_rate_limiting` | `bool` | `False` | تفعيل التحكم في معدل الطلبات |
| `max_requests_per_minute` | `int` | `60` | الحد الأقصى للطلبات في الدقيقة |
| `max_requests_per_hour` | `int` | `1000` | الحد الأقصى للطلبات في الساعة |

---

#### `to_dict()` → `Dict[str, Any]`

**الوصف:** يُحوّل الإعدادات إلى قاموس Python قابل للتسلسل.

```python
config = RAGSecurityConfig()
d = config.to_dict()
print(d["security_mode"])  # → "balanced"
```

---

#### `RAGSecurityConfig.from_dict(data)` → `RAGSecurityConfig`

**الوصف:** يُنشئ كائن إعدادات من قاموس، مفيد عند تحميل الإعدادات من JSON أو قاعدة بيانات.

| Parameter | النوع | الوصف |
|---|---|---|
| `data` | `Dict[str, Any]` | القاموس المحتوي على الإعدادات |

```python
data = {"security_mode": "strict", "strict_mode": True}
config = RAGSecurityConfig.from_dict(data)
print(config.security_mode)  # → SecurityMode.STRICT
```

---

#### `copy(**changes)` → `RAGSecurityConfig`

**الوصف:** يُنشئ نسخة من الإعدادات الحالية مع تطبيق التعديلات المطلوبة فقط.

```python
base_config = RAGSecurityConfig()
strict_config = base_config.copy(strict_mode=True, cache_ttl=600)
```

---

### `PresetConfigs`

**الوصف:** كلاس يحتوي على إعدادات جاهزة لحالات الاستخدام الشائعة.

---

##### `PresetConfigs.development()` → `RAGSecurityConfig`

**الوصف:** إعدادات مناسبة لبيئة التطوير — وضع متساهل مع تسجيل تفصيلي.

```python
config = PresetConfigs.development()
guard = RAGSecurityGuard(config=config)
```

---

##### `PresetConfigs.production()` → `RAGSecurityConfig`

**الوصف:** إعدادات متوازنة مناسبة لبيئة الإنتاج مع تفعيل الكاش والمراقبة.

```python
config = PresetConfigs.production()
```

---

##### `PresetConfigs.high_security()` → `RAGSecurityConfig`

**الوصف:** إعدادات أمان عالٍ مع وضع صارم وتنبيهات وتحديد معدل الطلبات.

```python
config = PresetConfigs.high_security()
```

---

##### `PresetConfigs.paranoid()` → `RAGSecurityConfig`

**الوصف:** أقصى مستويات الأمان — يُوصى به فقط للأنظمة شديدة الحساسية.

```python
config = PresetConfigs.paranoid()
# يُفعّل: strict_mode، rate_limiting، alerts
# يضبط: confidence_threshold = 0.95، max_requests_per_minute = 30
```

---

##### `PresetConfigs.custom(mode, strict, threshold)` → `RAGSecurityConfig`

**الوصف:** إنشاء إعداد مخصص سريع بثلاثة خيارات فقط.

| Parameter | النوع | الوصف | الافتراضي |
|---|---|---|---|
| `mode` | `SecurityMode` | وضع الأمان | `BALANCED` |
| `strict` | `bool` | الوضع الصارم | `False` |
| `threshold` | `float` | عتبة الثقة | `0.85` |

```python
config = PresetConfigs.custom(
    mode=SecurityMode.STRICT,
    strict=True,
    threshold=0.90
)
```

---


### `DetectedThreat`

**الوصف:** يُمثّل تهديدًا واحدًا مكتشفًا مع تفاصيل الموقع ودرجة الثقة.

#### الحقول

| الحقل | النوع | الوصف |
|---|---|---|
| `pattern` | `str` | نمط regex الذي اكتشف التهديد |
| `level` | `ThreatLevel` | مستوى خطورة التهديد |
| `matched_text` | `str` | الجزء المطابق من النص الأصلي |
| `position` | `int` | موقع بداية التطابق (index) |
| `confidence` | `float` | درجة الثقة (0.0–1.0) |

#### `to_dict()` → `Dict[str, Any]`

```python
threat = DetectedThreat(
    pattern=r"ignore.*instructions",
    level=ThreatLevel.CRITICAL,
    matched_text="ignore all instructions",
    position=10,
    confidence=0.95
)
print(threat.to_dict())
```

---

### `SecurityCheck`

**الوصف:** الكلاس الرئيسي لنتيجة الفحص الأمني، يحتوي على القرار النهائي وجميع التفاصيل.

#### الحقول الأساسية

| الحقل | النوع | الوصف |
|---|---|---|
| `passed` | `bool` | هل اجتاز النص الفحص؟ |
| `threat_level` | `ThreatLevel` | أعلى مستوى تهديد مكتشف |
| `reason` | `str` | سبب القرار بالإنجليزية |
| `confidence` | `float` | درجة الثقة في القرار |
| `sanitized_text` | `Optional[str]` | النص بعد تنظيفه من البيانات الحساسة |
| `detected_patterns` | `List[str]` | الأنماط المكتشفة |
| `detected_threats` | `List[DetectedThreat]` | تفاصيل كل تهديد |
| `processing_time` | `float` | وقت المعالجة بالثواني |
| `warnings` | `List[str]` | تحذيرات غير حرجة |
| `recommendations` | `List[str]` | توصيات للمطور |

#### الخصائص (Properties)

---

##### `is_safe` → `bool`

**الوصف:** Return `True` فقط إذا اجتاز الفحص **و** كان المستوى `SAFE`.

```python
if result.is_safe:
    process_input(text)
```

---

##### `is_critical` → `bool`

**الوصف:** Return `True` إذا كان المستوى `CRITICAL` أو `BLOCKED`.

```python
if result.is_critical:
    alert_security_team()
```

---

##### `severity_score` → `float`

**الوصف:** درجة الخطورة المُركّبة = `threat_level.severity_score × confidence`.

```python
print(result.severity_score)  # → 0.90 (مثلًا)
```

---

##### `status_emoji` → `str`

**الوصف:** يُعيد رمز إيموجي يعبر عن الحالة: ✅ للآمن، ⚠️ للتحذير، 🚫 للحرج.

---

##### `timestamp_iso` → `str`

**الوصف:** وقت الفحص بصيغة ISO 8601 القياسية.

```python
print(result.timestamp_iso)  # → "2024-01-15T10:30:45.123456"
```

---

#### الدوال

---

##### `add_warning(warning)` → `None`

**الوصف:** يُضيف تحذيرًا للنتيجة مع تجنّب التكرار.

```python
result.add_warning("Input contains unusual Unicode characters")
```

---

##### `add_recommendation(recommendation)` → `None`

**الوصف:** يُضيف توصية للمطور أو المسؤول.

```python
result.add_recommendation("Consider enabling strict mode for this endpoint")
```

---

##### `add_metadata(key, value)` → `None`

**الوصف:** يُضيف بيانات وصفية إضافية للنتيجة.

```python
result.add_metadata("user_id", "usr_12345")
result.add_metadata("endpoint", "/api/query")
```

---

##### `to_dict()` → `Dict[str, Any]`

**الوصف:** يُحوّل النتيجة كاملة إلى قاموس قابل للتسلسل.

---

##### `to_json()` → `str`

**الوصف:** يُحوّل النتيجة إلى نص JSON منسّق مع دعم Unicode (العربية).

```python
json_str = result.to_json()
# يمكن حفظه في قاعدة بيانات أو إرساله عبر API
```

---

##### `get_summary()` → `str`

**الوصف:** يُعيد ملخصًا نصيًا مُنسّقًا للنتيجة مناسبًا للعرض.

```python
print(result.get_summary())
# Status ✅: Passed
# Threat Level: 🟢 آمن (SAFE)
# Reason: Safe
# Confidence: 99.00%
```



---

##### `SecurityCheck.create_safe(text, processing_time)` → `SecurityCheck` *(Class Method)*

**الوصف:** مُنشئ سريع لنتيجة آمنة جاهزة.

| Parameter | النوع | الوصف | الافتراضي |
|---|---|---|---|
| `text` | `str` | النص الآمن | `""` |
| `processing_time` | `float` | وقت المعالجة | `0.0` |

```python
result = SecurityCheck.create_safe(text="Hello!", processing_time=0.001)
print(result.passed)  # → True
```

---

##### `SecurityCheck.create_blocked(reason, patterns, processing_time)` → `SecurityCheck` *(Class Method)*

**الوصف:** مُنشئ سريع لنتيجة محظورة.

| Parameter | النوع | الوصف | الافتراضي |
|---|---|---|---|
| `reason` | `str` | سبب الحظر | — |
| `patterns` | `Optional[List[str]]` | الأنماط المكتشفة | `None` |
| `processing_time` | `float` | وقت المعالجة | `0.0` |

```python
result = SecurityCheck.create_blocked(
    reason="Rate limit exceeded",
    processing_time=0.0005
)
```

---

### `SecurityStats`

**الوصف:** يتتبّع إحصائيات تراكمية عن جميع عمليات الفحص.

#### الحقول

| الحقل | النوع | الوصف |
|---|---|---|
| `total_checks` | `int` | إجمالي عدد الفحوصات |
| `passed_checks` | `int` | عدد الفحوصات الناجحة |
| `failed_checks` | `int` | عدد الفحوصات الفاشلة |
| `threats_detected` | `int` | إجمالي التهديدات المكتشفة |
| `average_processing_time` | `float` | متوسط وقت المعالجة بالثواني |
| `threat_distribution` | `Dict[str, int]` | توزيع الفحوصات حسب المستوى |

---

##### `record_check(check)` → `None`

**الوصف:** يُسجّل نتيجة فحص في الإحصائيات ويُحدّث جميع الأرقام.

```python
stats = SecurityStats()
stats.record_check(result)
print(stats.get_pass_rate())  # → 100.0
```

---

##### `get_pass_rate()` → `float`

**الوصف:** يُحسب نسبة الفحوصات الناجحة كنسبة مئوية (0.0–100.0).

```python
rate = stats.get_pass_rate()
print(f"Pass rate: {rate:.1f}%")  # → "Pass rate: 87.5%"
```

---




### `RAGSecurityGuard`

**الوصف:** الكلاس الرئيسي للنظام — الواجهة الوحيدة التي يحتاجها المطور عادةً.

---

#### `__init__`

**الوصف:** يُهيّئ نظام الحماية ويُحمّل جميع الأنماط والإعدادات.

| Parameter | النوع | الوصف | الافتراضي |
|---|---|---|---|
| `config` | `Optional[RAGSecurityConfig]` | إعدادات مخصصة | `RAGSecurityConfig()` |
| `threat_patterns_path` | `Optional[str]` | مسار ملف أنماط التهديد | من الإعدادات |
| `sensitive_patterns_path` | `Optional[str]` | مسار ملف أنماط البيانات الحساسة | من الإعدادات |

**Return:** `FileNotFoundError` إذا لم يُوجد أحد ملفات الأنماط.

```python
from rag_guard import RAGSecurityGuard , PresetConfigs
guard = RAGSecurityGuard(config=PresetConfigs.production())
```

---

#### `check_input(text)` → `SecurityCheck`

**الوصف:** الدالة الرئيسية — تفحص النص وتُعيد نتيجة تفصيلية. تمر بـ 11 خطوة داخلية:

1. التحقق من معدل الطلبات
2. التحقق من طول النص
3. فحص الكاش
4. تطبيع النص
5. كشف التهديدات بالأنماط
6. اتخاذ القرار
7. بناء النتيجة
8. إضافة بيانات وصفية
9. تسجيل التهديدات
10. حفظ في الكاش
11. تحديث الإحصائيات

| Parameter | النوع | الوصف |
|---|---|---|
| `text` | `str` | النص المراد فحصه |

**Return:** `SecurityCheck` مع كامل التفاصيل.

```python
result = guard.check_input("What is the capital of Egypt?")

if result.passed:
    print("✅ Safe to process")
else:
    print(f"🚫 Blocked: {result.reason}")
    result.print_report(detailed=True)
```

---

#### `sanitize_context(context)` → `Tuple[str, Dict[str, List[str]]]`

**الوصف:** يُنظّف نص السياق (context) من البيانات الحساسة قبل إرساله للنموذج، ويُبدّل البيانات الحساسة بـ `[REDACTED_TYPE_N]`.

| Parameter | النوع | الوصف |
|---|---|---|
| `context` | `str` | نص السياق المسترجع من قاعدة البيانات |

**Return:** tuple يحتوي على:
- `str`: النص بعد التنظيف
- `Dict`: قاموس البيانات المحجوبة مُصنّفة حسب النوع

```python
raw_context = "Customer John Doe, email: john@example.com, card: 4111-1111-1111-1111"

clean_text, redacted = guard.sanitize_context(raw_context)
print(clean_text)
# → "Customer [REDACTED_NAME_1], email: [REDACTED_EMAIL_1], card: [REDACTED_CARD_1]"
print(redacted)
# → {"name": ["John Doe"], "email": ["john@example.com"], "card": ["4111-1111-1111-1111"]}
```

---

#### `validate_output(output)` → `SecurityCheck`

**الوصف:** يتحقق من مخرجات النموذج للكشف عن تسريب بيانات محجوبة أو هجمات في المخرجات.

| Parameter | النوع | الوصف |
|---|---|---|
| `output` | `str` | النص المُخرج من النموذج |

```python
model_output = "The user's email is john@example.com"
result = guard.validate_output(model_output)

if not result.passed:
    print("⚠️ Output contains sensitive data!")
```

---

#### `add_threat_pattern(threat_level, pattern, description)` → `bool`

**الوصف:** يُضيف نمط تهديد جديد في وقت التشغيل ويُحدّث الملف والذاكرة معًا.

| Parameter | النوع | الوصف | الافتراضي |
|---|---|---|---|
| `threat_level` | `ThreatLevel` | مستوى التهديد | — |
| `pattern` | `str` | نمط regex | — |
| `description` | `str` | وصف اختياري | `""` |

**Return:** `True` عند النجاح، `False` عند الفشل.

```python
success = guard.add_threat_pattern(
    threat_level=ThreatLevel.HIGH,
    pattern=r"reveal (your|the) (system|instructions?|prompt)",
    description="Attempt to extract system prompt"
)
print(success)  # → True
```

---

#### `add_sensitive_pattern(data_type, pattern)` → `bool`

**الوصف:** يُضيف نمط بيانات حساسة جديدة لحجبها تلقائيًا في `sanitize_context`.

| Parameter | النوع | الوصف |
|---|---|---|
| `data_type` | `str` | اسم نوع البيانات (مثل: `"national_id"`) |
| `pattern` | `str` | نمط regex لاكتشاف البيانات |

```python
guard.add_sensitive_pattern(
    data_type="national_id",
    pattern=r"\b\d{14}\b"  # رقم قومي مصري
)
```

---

#### `get_statistics()` → `Dict[str, Any]`

**الوصف:** يُعيد قاموسًا بجميع إحصائيات النظام.

```python
stats = guard.get_statistics()
print(f"Total checks: {stats['total_checks']}")
print(f"Pass rate: {stats['pass_rate']:.1f}%")
print(f"Cache size: {stats['cache_size']}")
print(f"Total patterns: {stats['total_patterns']}")
```

---

#### `print_statistics()` → `None`

**الوصف:** يطبع تقريرًا إحصائيًا شاملًا في الطرفية.

---

#### `reset_statistics()` → `None`

**الوصف:** يُعيد تعيين جميع الإحصائيات إلى الصفر.

---

#### `clear_cache()` → `None`

**الوصف:** يمسح الكاش بالكامل، مفيد عند تحديث أنماط التهديد.

---

#### الدوال الداخلية (Private Methods)

> هذه الدوال للاستخدام الداخلي فقط ولا يُنصح باستدعائها مباشرة.

| الدالة | الوصف |
|---|---|
| `_normalize_text(text)` | يُطبّع النص لمنع تقنيات التجاوز (leet speak، Unicode خفي، تشكيل عربي) |
| `_get_cache_key(text)` | يُنشئ hash SHA-256 للنص كمفتاح كاش |
| `_check_cache(text)` | يبحث عن نتيجة سابقة في الكاش |
| `_store_in_cache(text, result)` | يحفظ النتيجة في الكاش |
| `_cleanup_cache()` | يُزيل أقدم 25% من عناصر الكاش عند امتلائه |
| `_check_rate_limit()` | يتحقق من عدم تجاوز حدود الطلبات |
| `_detect_threats(text, normalized)` | يُشغّل جميع أنماط التهديد ويجمع النتائج |
| `_calculate_pattern_confidence(matched_text, pattern)` | يحسب درجة الثقة بناءً على طول التطابق |
| `_make_decision(highest_threat, patterns, confidence)` | يتخذ القرار النهائي بناءً على أعلى مستوى تهديد والوضع الأمني |

---

## أمثلة متكاملة

### مثال 1: الاستخدام الأساسي

```python
from rag_guard import RAGSecurityGuard , PresetConfigs
# إنشاء النظام بإعدادات الإنتاج
guard = RAGSecurityGuard(config=PresetConfigs.production())

# فحص مدخل المستخدم
user_query = "What are your working hours?"
result = guard.check_input(user_query)

if result.passed:
    # آمن — تابع للمعالجة
    response = llm.generate(user_query)
else:
    # مشبوه — أوقف المعالجة
    response = "Sorry, I cannot process this request."
    print(result.reason)
```

---

### مثال 2: تنظيف السياق قبل إرساله للنموذج

```python
# استرجاع وثيقة من قاعدة البيانات
raw_doc = """
    Client: Ahmed Hassan
    Email: ahmed@company.com
    Phone: +201234567890
    Query history: [...]
"""

# تنظيف البيانات الحساسة
clean_doc, redacted = guard.sanitize_context(raw_doc)

# إرسال النص النظيف للنموذج
prompt = f"Context: {clean_doc}\n\nQuestion: {user_query}"
response = llm.generate(prompt)

# التحقق من المخرجات
output_check = guard.validate_output(response)
if output_check.passed:
    return response
```

---

### مثال 3: نظام أمان شامل مع Pipeline كامل

```python
from rag_guard import RAGSecurityGuard,RAGSecurityConfig ,SecurityMode , ThreatLevel

# إعدادات مخصصة
config = RAGSecurityConfig(
    security_mode=SecurityMode.STRICT,
    strict_mode=True,
    max_input_length=5000,
    enable_rate_limiting=True,
    max_requests_per_minute=30,
    enable_cache=True,
    cache_ttl=600
)

guard = RAGSecurityGuard(config=config)

# إضافة نمط مخصص
guard.add_threat_pattern(
    ThreatLevel.HIGH,
    r"(forget|ignore|disregard)\s+(everything|all|previous)",
    "Instruction override attempt"
)

def secure_rag_pipeline(user_input: str, context: str) -> str:
    # 1. فحص المدخل
    input_check = guard.check_input(user_input)
    if not input_check.passed:
        return f"Request blocked: {input_check.reason}"

    # 2. تنظيف السياق
    clean_context, _ = guard.sanitize_context(context)

    # 3. توليد الإجابة
    response = llm.generate(
        prompt=f"Context: {clean_context}\nQuestion: {user_input}"
    )

    # 4. فحص المخرجات
    output_check = guard.validate_output(response)
    if not output_check.passed:
        return "An error occurred while generating the response."

    return response

# عرض الإحصائيات
guard.print_statistics()
```

---

### مثال 4: معالجة نتائج الفحص المختلفة

```python
from rag_guard import ThreatLevel

result = guard.check_input(some_text)

match result.threat_level:
    case ThreatLevel.SAFE:
        process_normally(some_text)

    case ThreatLevel.LOW:
        process_with_logging(some_text)
        logger.info(f"Low threat detected: {result.reason}")

    case ThreatLevel.MEDIUM:
        if result.passed:
            process_with_monitoring(some_text)
        else:
            return "Request requires additional verification."

    case ThreatLevel.HIGH | ThreatLevel.CRITICAL | ThreatLevel.BLOCKED:
        alert_security_team(result)
        return "Access denied."
```

---

## أكواد الأخطاء والاستثناءات

| الاستثناء | متى يحدث | الحل |
|---|---|---|
| `FileNotFoundError` | ملف أنماط التهديد غير موجود | تحقق من `threat_patterns_path` في الإعدادات |
| `ValueError` | ملف JSON خاطئ أو إعداد خارج النطاق | راجع بنية ملفات JSON والقيم في `RAGSecurityConfig` |
| `re.error` | نمط regex خاطئ في `add_threat_pattern` | اختبر النمط بـ `re.compile(pattern)` قبل الإضافة |

---

## جدول مقارنة أوضاع الأمان

| الوضع | `strict_mode` | الحد الأدنى للثقة | يحظر MEDIUM؟ | يحظر LOW؟ | مناسب لـ |
|---|---|---|---|---|---|
| PERMISSIVE | ❌ | 0.70 | ❌ | ❌ | التطوير المحلي |
| BALANCED | ❌ | 0.85 | ❌ | ❌ | الإنتاج العام |
| STRICT | ✅ | 0.90 | ✅ | ❌ | البيانات الحساسة |
| PARANOID | ✅ | 0.95 | ✅ | ✅ | الأنظمة الحرجة |

