# 📘 RAGSystem — النظام الأساسي

## نظرة عامة

`RAGSystem` هو النظام الجوهري في المكتبة. يعمل كطبقة تنسيق (Orchestration Layer) نقية تربط كل المكونات معًا: قاعدة البيانات المتجهة، نموذج اللغة، المقطّع، ومدير السياق. كل هذه المكونات تُحقن من الخارج مما يجعل النظام مرنًا جدًا وقابلًا للتكوين.

---

## التثبيت والاستيراد

```python
from rag.core import RAGSystem, RAGConfig
from rag.core import LoadedDocument   # مطلوب لإضافة المستندات
```

---

## `LoadedDocument` — نموذج المستند

كلاس يمثل مستندًا جاهزًا للإضافة إلى النظام.

```python
LoadedDocument(
    page_content: str,
    metadata: Dict[str, Any] = {},
    doc_id: Optional[str] = None   # يُولَّد تلقائيًا إذا لم يُحدَّد
)
```

| الخاصية | النوع | الوصف |
|---|---|---|
| `page_content` | `str` | محتوى النص |
| `metadata` | `Dict[str, Any]` | بيانات وصفية اختيارية |
| `doc_id` | `str` | معرّف فريد — يُولَّد تلقائيًا إن لم يُعطَ |

**الدوال:**

| الدالة | الوصف |
|---|---|
| `to_dict()` | تحويل المستند إلى قاموس `{doc_id, page_content, metadata}` |
| `__repr__()` | عرض نصي مختصر للمستند |

**مثال:**
```python
doc = LoadedDocument(
    page_content="الذكاء الاصطناعي هو...",
    metadata={"source": "كتاب AI", "page": 1},
    doc_id="ai_intro"
)
print(doc)
# LoadedDocument(doc_id='ai_intro', preview='الذكاء الاصطناعي هو...'...)
```

---

## الأنواع المخصصة | Custom Types

```python
# يقبل ثلاثة أشكال للـ Prompt المخصص:
#   1) PromptTemplate — أي كائن له .format(context=..., question=...)
#   2) Callable       — دالة (context, question) -> str
#   3) str            — نص ثابت يحتوي على {context} و {question}
PromptInput = Union[Any, Callable[[str, str], str], str]
```

---

## الإعدادات — `RAGConfig`

```python
config = RAGConfig(
    # ── الاسترجاع | Retrieval ──────────────────────────────────
    top_k=5,                        # عدد القطع المسترجعة
    min_score=0.0,                  # الحد الأدنى لدرجة التشابه

    # ── اللغة والـ Prompt | Language & Prompt ──────────────────
    prompt_language="ar",           # لغة الـ prompt ('ar' أو 'en')
    include_few_shot=False,         # تضمين أمثلة في الـ PromptRouter

    # ── توجيه الـ Prompt | Prompt Routing ──────────────────────
    enable_prompt_routing=False,    # تفعيل PromptRouter التلقائي

    # ── إعادة الترتيب | Reranking ──────────────────────────────
    enable_reranking=False,         # تفعيل إعادة الترتيب
    rerank_mode="hybrid",           # وضع إعادة الترتيب
    rerank_top_k=5,                 # عدد النتائج بعد إعادة الترتيب
    rerank_original_weight=0.5,     # وزن الدرجة الأصلية
    rerank_llm_weight=0.3,          # وزن درجة نموذج اللغة
    rerank_diversity_weight=0.1,    # وزن التنوع
    rerank_length_weight=0.1,       # وزن الطول
)
```

---

## الدوال الرئيسية

### `__init__`

```python
RAGSystem(
    vector_db,
    llm,
    chunker,
    context_manager,
    config=None,
    prompt=None
)
```

**الوصف:** تهيئة نظام RAG الأساسي.

| المعامل | النوع | الوصف |
|---|---|---|
| `vector_db` | `Any` | قاعدة بيانات متجهة تحتوي على: `add`, `search`, `remove_by_doc_id`, `save`, `load` |
| `llm` | `Any` | نموذج اللغة يحتوي على: `generate` |
| `chunker` | `Any` | مقطّع النصوص يحتوي على: `chunk_text` أو `chunk` |
| `context_manager` | `Any` | مدير السياق يحتوي على: `build` |
| `config` | `RAGConfig` | إعدادات النظام (اختياري) |
| `prompt` | `PromptInput` | قالب Prompt مخصص (اختياري) — انظر `PromptInput` أعلاه |

**ملاحظة:** جميع المعاملات الأربعة الأولى إلزامية — يرمي `ValueError` إذا كان أيٌّ منها `None`.

**أولوية الـ Prompt:**
```
1. prompt مخصص (أُعطي في __init__ أو set_prompt)
2. PromptRouter (إذا enable_prompt_routing=True ولا يوجد prompt مخصص)
3. _build_prompt الافتراضي المدمج
```

---

### `add_documents`

```python
add_documents(docs: List[LoadedDocument]) -> Dict[str, int]
```

**الوصف:** إضافة مستندات إلى النظام — يقوم بتقطيعها وإضافتها لقاعدة البيانات دفعةً واحدة.

| المعامل | النوع | الوصف |
|---|---|---|
| `docs` | `List[LoadedDocument]` | قائمة من كائنات `LoadedDocument` |

**Return:** `Dict[str, int]` — قاموس `{doc_id: عدد_القطع}`

> ⚠️ **تنبيه:** الدالة تقبل `List[LoadedDocument]` وليس `Dict[str, str]`.
> الدالة غير المتزامنة `aadd_documents` تقبل `Dict[str, str]` — انظر قسم Async API.

**مثال:**
```python
docs = [
    LoadedDocument(page_content="الذكاء الاصطناعي هو...", doc_id="ai_intro"),
    LoadedDocument(page_content="تعلم الآلة هو فرع من...", doc_id="ml_intro"),
]
results = rag.add_documents(docs)
print(results)  # {'ai_intro': 3, 'ml_intro': 2}
```

---

### `retrieve`

```python
retrieve(query: str, top_k: Optional[int] = None) -> List[Tuple[Any, float]]
```

**الوصف:** استرجاع القطع الأكثر صلة بالاستعلام من قاعدة البيانات، مع دعم إعادة الترتيب تلقائيًا إن كانت مفعّلة.

| المعامل | النوع | الوصف |
|---|---|---|
| `query` | `str` | استعلام المستخدم |
| `top_k` | `int` | تجاوز العدد الافتراضي للنتائج (اختياري) |

**Return:** `List[Tuple[chunk, score]]`

**مثال:**
```python
results = rag.retrieve("ما هو الذكاء الاصطناعي؟")
for chunk, score in results:
    print(f"Score: {score:.2f} | {chunk.text[:100]}")
```

---

### `generate`

```python
generate(
    query: str,
    include_sources: bool = False,
    language: Optional[str] = None,
    **llm_kwargs
) -> str
```

**الوصف:** توليد إجابة كاملة للاستعلام (استرجاع + بناء سياق + توليد).

| المعامل | النوع | الوصف |
|---|---|---|
| `query` | `str` | استعلام المستخدم |
| `include_sources` | `bool` | إضافة المصادر للإجابة |
| `language` | `str` | `'ar'` أو `'en'`، يُكشف تلقائيًا إن لم يُحدَّد |
| `**llm_kwargs` | `Any` | معاملات إضافية لنموذج اللغة |

**يُرجع:** `str` — نص الإجابة

**مثال:**
```python
answer = rag.generate("ما هو الذكاء الاصطناعي؟", include_sources=True)
print(answer)
```

---

### `set_prompt`

```python
set_prompt(prompt: Optional[PromptInput]) -> None
```

**الوصف:** تغيير أو حذف الـ Prompt المخصص بعد إنشاء النظام.

| المعامل | النوع | الوصف |
|---|---|---|
| `prompt` | `PromptInput \| None` | القالب الجديد، أو `None` للعودة للـ PromptRouter / الافتراضي |

**مثال:**
```python
# تغيير الـ prompt
rag.set_prompt("السياق: {context}\nالسؤال: {question}\nالإجابة:")

# العودة للافتراضي
rag.set_prompt(None)
```

---

### `remove_document`

```python
remove_document(doc_id: str) -> int
```

**الوصف:** حذف مستند بالكامل من النظام.

| المعامل | النوع | الوصف |
|---|---|---|
| `doc_id` | `str` | معرّف المستند |

**يُرجع:** `int` — عدد القطع المحذوفة

---

### `save` / `load`

```python
save(path: str) -> None

# load دالة كلاسية (classmethod)
RAGSystem.load(
    path,
    vector_db,
    llm,
    chunker,
    context_manager,
    config=None
) -> RAGSystem
```

**الوصف:** حفظ وتحميل النظام من القرص. يحفظ `save` قاعدة البيانات المتجهة والإحصائيات. يعيد `load` بناء النظام كاملاً.

---

### `get_stats`

```python
get_stats() -> Dict[str, Any]
```

**الوصف:** الحصول على إحصائيات النظام.

**Return:**
```python
{
    "total_documents": 10,
    "total_chunks": 45,
    "total_queries": 100,
    "successful_queries": 98,
    "failed_queries": 2,
    "vector_db_size": 45,
    "llm_available": True,
    "chunker_type": "TextSplitter"
}
```

---

### `cleanup`

```python
cleanup() -> None
```

**الوصف:** تنظيف الموارد وإغلاق الاتصالات لجميع المكونات (vector_db, llm, chunker, context_manager) إن كانت تدعم `cleanup()`.

---

## الدوال المساعدة الداخلية

هذه الدوال للاستخدام الداخلي — لا يُنصح باستدعائها مباشرةً.

| الدالة | الوصف |
|---|---|
| `_resolve_prompt(query, context, language)` | يُطبّق أولوية الـ Prompt (مخصص → Router → افتراضي) |
| `_build_prompt(query, context, language_pr)` | يبني الـ Prompt الافتراضي المدمج (عربي/إنجليزي) |
| `_format_sources(chunks, max_sources=3)` | يُنسّق قائمة المصادر للعرض |
| `_detect_language_simple(text)` | يكشف لغة النص (`'ar'` أو `'en'`) بناءً على نطاق Unicode |

---

## الواجهة غير المتزامنة (Async API)

| الدالة | توقيع المُدخل | الوصف |
|---|---|---|
| `aadd_documents(docs)` | `Dict[str, str]` | إضافة مستندات بشكل غير متزامن (متوازٍ) |
| `aretrieve(query, top_k)` | — | استرجاع غير متزامن |
| `agenerate(query, ...)` | — | توليد غير متزامن |
| `astream(query, ...)` | — | بث الإجابة رمزًا بعد رمز |

> ⚠️ **تنبيه:** `aadd_documents` تقبل `Dict[str, str]` (على عكس النسخة المتزامنة التي تقبل `List[LoadedDocument]`).

---

## دعم Context Manager

يدعم النظام كلاً من `with` و`async with`:

```python
# متزامن
with RAGSystem(vector_db, llm, chunker, ctx_manager) as rag:
    rag.add_documents([...])
    print(rag.generate("سؤال؟"))
# يتم استدعاء cleanup() تلقائيًا

# غير متزامن
async with RAGSystem(vector_db, llm, chunker, ctx_manager) as rag:
    await rag.aadd_documents({...})
    print(await rag.agenerate("سؤال؟"))
```

---

## `__repr__`

```python
print(rag)
# RAGSystem(docs=10, chunks=45, queries=100)
```

---

## مثال عملي كامل

```python
from rag.core import RAGSystem, RAGConfig, LoadedDocument
from vector_database import FAISSVectorDatabase
from embeddings import OpenAIEmbedder
from llm import OpenAIInterface
from chunks import TextSplitter
from context import ContextManager

# --- 1. إعداد المكونات ---
embedder = OpenAIEmbedder(api_key="sk-...")
vector_db = FAISSVectorDatabase(embedder=embedder)
llm = OpenAIInterface(api_key="sk-...")
chunker = TextSplitter(chunk_size=500, overlap=50)
ctx_manager = ContextManager()

# --- 2. إنشاء النظام ---
config = RAGConfig(top_k=5, prompt_language="ar")
rag = RAGSystem(
    vector_db=vector_db,
    llm=llm,
    chunker=chunker,
    context_manager=ctx_manager,
    config=config,
)

# --- 3. إضافة المستندات ---
docs = [
    LoadedDocument(
        page_content="الذكاء الاصطناعي هو مجال علوم الحاسوب...",
        doc_id="ai_intro"
    ),
    LoadedDocument(
        page_content="تعلم الآلة هو فرع من الذكاء الاصطناعي...",
        doc_id="ml_intro"
    ),
]
results = rag.add_documents(docs)
print(f"تم إضافة: {results}")

# --- 4. الاستعلام ---
answer = rag.generate(
    "ما الفرق بين الذكاء الاصطناعي وتعلم الآلة؟",
    include_sources=True,
    language="ar",
)
print(answer)

# --- 5. تغيير الـ Prompt ---
rag.set_prompt("السياق:\n{context}\n\nالسؤال: {question}\nالإجابة:")

# --- 6. الإحصائيات ---
print(rag.get_stats())

# --- 7. الحفظ والتحميل ---
rag.save("./my_rag_system")
rag_loaded = RAGSystem.load(
    "./my_rag_system",
    vector_db=vector_db,
    llm=llm,
    chunker=chunker,
    context_manager=ctx_manager,
)

# --- 8. استخدام context manager ---
with RAGSystem(vector_db, llm, chunker, ctx_manager) as rag:
    rag.add_documents([LoadedDocument(page_content="محتوى...", doc_id="doc1")])
    print(rag.generate("سؤال؟"))
# يتم تنظيف الموارد تلقائيًا

# --- 9. الاستخدام غير المتزامن ---
import asyncio

async def async_example():
    # aadd_documents تقبل Dict[str, str]
    await rag.aadd_documents({"doc": "محتوى..."})
    answer = await rag.agenerate("ما هو الذكاء الاصطناعي؟")
    print(answer)

    # بث الإجابة
    async for token in rag.astream("اشرح تعلم الآلة"):
        print(token, end="", flush=True)

asyncio.run(async_example())
```