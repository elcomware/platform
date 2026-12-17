import { arabicCareers } from './careersText'
import { arabicOfferScope } from './offerScope'
import { arabicStages } from './arabicStages'
import { arabicInterior } from './arabicInterior'
import { arabicShowcase } from './arabicShowcase'
import { arabicResources } from './arabicResources'
import { arabicLetterhead } from './arabicLetterhead'
import { arabicDiscovery } from './arabicDiscovery'
import { arabicBrief } from './arabicBrief'
import { arabicFront } from './arabicFront'
import { arabicCatalog } from './arabicCatalog'
import { arabicMenus } from './arabicMenus'
const labels: Record<string, string> = {
  Careers: 'الوظائف',
  'Site information': 'معلومات الموقع',
  'Privacy in this prototype': 'الخصوصية في هذا النموذج التجريبي',
  'This is a demonstration of the Elcomware website. Use fictional details whenever you try the project form.':
    'هذه نسخة تجريبية من موقع Elcomware. استخدموا بيانات وهمية عند تجربة نموذج المشروع.',
  'Sending a test brief': 'إرسال طلب تجريبي',
  'Submitting a brief saves your answers in the demo CRM and creates a conversation in the team inbox. The records remain in this workspace until its owner resets the demo. Use only fictional names, organisations and contact details.':
    'عند إرسال الطلب، تُحفظ إجاباتكم في نظام إدارة علاقات العملاء التجريبي وتُفتح محادثة في صندوق وارد الفريق. تبقى السجلات في مساحة العمل حتى يعيد مالكها ضبط النسخة التجريبية. يرجى استخدام أسماء ومؤسسات وبيانات اتصال وهمية فقط.',
  'Who can see the demo': 'من يمكنه رؤية النسخة التجريبية؟',
  'Anyone with access to this demo can switch between the team and client views. Leave out confidential information. Choosing a preferred contact method does not send an email, a text or a WhatsApp message.':
    'يمكن لكل من يملك صلاحية الدخول إلى النسخة التجريبية التبديل بين واجهتَي الفريق والعميل. تجنّبوا المعلومات السرية. لن يؤدي اختيار وسيلة التواصل المفضلة إلى إرسال بريد إلكتروني أو رسالة نصية أو رسالة واتساب.',
  'Downloading a brief': 'تنزيل نسخة من الطلب',
  'If you download a copy, it contains the details you entered. You control that file. Remove it from your downloads after testing on a shared device.':
    'يتضمن الملف الذي تنزّلونه البيانات التي أدخلتموها، وهو تحت مسؤوليتكم. احذفوه من مجلد التنزيلات إذا كنتم تستخدمون جهازًا مشتركًا.',
  'Browser settings': 'إعدادات المتصفح',
  'The site can remember your display preference in this browser. To reset it, clear the site data in your browser settings.':
    'يمكن للموقع تذكّر تفضيلات العرض في هذا المتصفح. لإعادة ضبطها، امسحوا بيانات الموقع من إعدادات المتصفح.',
  'Return to the form': 'العودة إلى النموذج',
  'Where do you need help?': 'أين تحتاجون إلى المساعدة؟',
  'Start with the question you face today. Clarify what your organisation stands for, build a solution or put one into everyday use. Each service can stand alone.':
    'ابدؤوا بالسؤال الأهم لكم اليوم. حدّدوا هوية مؤسستكم، أو طوّروا حلًا، أو ابدؤوا استخدامه في العمل اليومي. يمكن طلب كل خدمة على حدة.',
  'Purpose and identity': 'الغاية والهوية',
  'View options and pricing': 'استكشاف الخيارات والأسعار',
  'Design and engineering': 'التصميم والهندسة',
  'Launch and support': 'الإطلاق والدعم',
  'Compare prices and plan my project': 'مقارنة الأسعار والتخطيط لمشروعي',
  'Explore products in development': 'استكشاف المنتجات قيد التطوير',
  Products: 'المنتجات',
  'In the workshop': 'في ورشتنا',
  'Two tools we’re developing for the people who build websites and prepare books for publication.':
    'نطوّر أداتين لمصمّمي المواقع ولمَن يُعِدّون الكتب للنشر.',
  'Web design': 'تصميم المواقع',
  'Design a website visually, arrange each section and check the layout on different screens before handing it over.':
    'صمّموا الموقع بصريًا ورتّبوا أقسامه وتحقّقوا من ظهوره على الشاشات المختلفة قبل تسليمه.',
  'In development': 'قيد التطوير',
  Publishing: 'النشر',
  'Prepare a manuscript for publication and work on its cover and interior pages together.':
    'جهّزوا المخطوطة للنشر وصمّموا الغلاف والصفحات الداخلية معًا.',
  'Field notes': 'ملاحظات ميدانية',
  'Short exercises to try with your team before you commission a redesign, change software or order equipment.':
    'تمارين قصيرة يمكن تجربتها مع فريقكم قبل طلب تصميم جديد أو تغيير البرمجيات أو شراء المعدات.',
  'Search guides': 'البحث في الأدلة',
  'Read guide': 'قراءة الدليل',
  'No guides found': 'لم نجد أدلة مطابقة',
  'Try a shorter search or clear the filter.': 'جرّبوا عبارة أقصر أو امسحوا عامل التصفية.',
  'Clear search': 'مسح البحث',
  'Guide library': 'مكتبة الأدلة',
  'Try “desk” or “letter”': 'جرّبوا «مكتب» أو «رسالة»',
  'We start with people.': 'نبدأ بالإنسان.',
  'Elcomware brings brand design, software engineering and ergonomics together in Lomé, Togo. We believe the tools people use every day should adapt to them.':
    'تجمع Elcomware بين تصميم الهوية وهندسة البرمجيات وتهيئة أماكن العمل في لومي، توغو. نؤمن بأن الأدوات اليومية ينبغي أن تتكيّف مع من يستخدمها.',
  'Our method': 'منهجنا',
  'From observation to handover.': 'من الملاحظة إلى التسليم.',
  'Stage 01': 'المرحلة الأولى',
  'Explore options': 'استكشاف الخيارات',
  'We observe one task from start to finish and agree on what needs to improve.':
    'نراقب مهمة واحدة من بدايتها إلى نهايتها ونتفق على ما يحتاج إلى تحسين.',
  'Your role': 'دوركم',
  'Introduce the people who do the work. Share a sample, a deadline and a budget range.':
    'عرّفونا بمن ينجز العمل، وقدّموا نموذجًا وحدّدوا المهلة والميزانية التقريبية.',
  'What you receive': 'ما تحصلون عليه',
  'A written brief with priorities, constraints and a way to check success.':
    'موجز مكتوب بالأولويات والقيود ومعايير قياس النجاح.',
  'Stage 02': 'المرحلة الثانية',
  'We turn the brief into a sample your team can try, from a working form to a full-size desk layout.':
    'نحوّل الطلب إلى نموذج يجرّبه فريقكم، من استمارة عملية إلى تصميم مكتب بالحجم الطبيعي.',
  'Ask staff to try the sample, flag problems and approve the changes that matter most.':
    'اطلبوا من الموظفين تجربة النموذج وتحديد المشكلات واعتماد أهم التغييرات.',
  'A tested prototype, a list of decisions and a costed plan for delivery.':
    'نموذج مجرّب وسجلّ بالقرارات وخطة تنفيذ تشمل التكاليف.',
  'Stage 03': 'المرحلة الثالثة',
  'We put the design in place and walk through a normal working day with your team.':
    'ننفّذ الحل ونجرب مع فريقكم خطوات يوم عمل عادي.',
  'Arrange access, name the person responsible for upkeep and check the finished work with us.':
    'وفّروا صلاحية الوصول وحدّدوا مسؤول الصيانة وراجعوا العمل المنجز معنا.',
  'The finished setup, editable files or equipment records, training and a maintenance guide.':
    'تجهيز كامل وملفات قابلة للتعديل أو سجلات للمعدّات وتدريب ودليل للصيانة.',
  'Our work': 'أعمالنا',
  'Choose an example to see the brief, the proposed design and how we would test it. These four projects illustrate our approach using fictional organisations.':
    'اختاروا مثالًا للاطلاع على الطلب والتصميم المقترح وكيفية اختباره. توضّح هذه المشاريع الأربعة أسلوبنا عبر مؤسسات افتراضية.',
  'All projects': 'جميع المشاريع',
  'View concept': 'عرض التصوّر',
  'No projects match this filter.': 'لا توجد مشاريع تطابق هذا الاختيار.',
  'Project index': 'فهرس المشاريع',
  'Filter by project type': 'التصفية حسب نوع المشروع',
  Sectors: 'القطاعات',
  'Who we work with': 'مع من نعمل',
  'A school office, a grants team and a reception desk each have a different rhythm. See how those differences shape the brief.':
    'لكل من مكتب المدرسة وفريق المنح ومكتب الاستقبال طريقة عمل خاصة. تعرّفوا على أثر هذه الفروق في تحديد احتياجات المشروع.',
  '01 / Brand identity': '٠١ / الهوية البصرية',
  'Help families find the right dates and documents, whether they visit the school office or read a message on a phone.':
    'ساعدوا الأسر على معرفة المواعيد والوثائق المطلوبة سواء في مكتب المدرسة أو من خلال الهاتف.',
  '02 / Software': '٠٢ / البرمجيات',
  'Make it simple to check opening hours, pick a session and reserve a place on a phone.':
    'سهّلوا معرفة ساعات العمل واختيار جلسة وحجز مقعد عبر الهاتف.',
  '03 / Software': '٠٣ / البرمجيات',
  'Let applicants follow a funding request while programme staff check documents and assign reviewers.':
    'مكّنوا مقدّمي الطلبات من متابعة طلب التمويل بينما يتحقّق فريق البرنامج من الوثائق ويوزّع المهام على المراجعين.',
  '04 / Workspaces': '٠٤ / مساحات العمل',
  'Make it easy to greet a visitor, check a booking and exchange paperwork at a desk shared across shifts.':
    'سهّلوا استقبال الزوار والتحقّق من الحجوزات وتبادل المستندات على مكتب مشترك بين مناوبات مختلفة.',
  'This page is no longer available.': 'لم تعد هذه الصفحة متاحة.',
  'Choose a starting point': 'اختاروا نقطة البداية',
  'Prices are illustrative. We confirm the scope and cost with you before work starts.':
    'الأسعار استرشادية. نتفق معكم على نطاق العمل وتكلفته قبل البدء.',
  'Include in my brief': 'إضافة إلى طلبي',
  'Combine offers and estimate my budget': 'الجمع بين العروض وتقدير الميزانية',
  'Where we start': 'من أين نبدأ',
  'What we deliver': 'ما نقدّمه',
  Handover: 'التسليم',
  'Design concept': 'تصوّر تصميمي',
  Guide: 'دليل',
  'Related pages': 'صفحات ذات صلة',
  'All guides': 'جميع الأدلة',
  'Back to projects': 'العودة إلى المشاريع',
  'This design study uses a fictional brief. It proposes a solution for discussion.':
    'تستند دراسة التصميم هذه إلى طلب افتراضي وتعرض حلًا قابلًا للنقاش.',
  'The challenge': 'التحدي',
  'The approach': 'أسلوب العمل',
  'The proposal': 'المقترح',
  'How to test it': 'طريقة الاختبار',
  'Helping people work better': 'نعمل ليعمل الناس بشكل أفضل',
  Services: 'الخدمات',
  'Page unavailable': 'الصفحة غير متاحة',
  'Page not found.': 'تعذّر العثور على الصفحة.',
  'Choose a language to return home.': 'اختاروا لغة للعودة إلى الصفحة الرئيسية.',
  'Home in English': 'الصفحة الرئيسية بالإنجليزية',
  'Studio page': 'صفحة الاستوديو',
  Insights: 'رؤى',
  About: 'نبذة عنا',
  'Project brief': 'طلب مشروع',
}
export const arabic: Record<string, string> = {
  ...labels,
  ...arabicResources,
  ...arabicLetterhead,
  ...arabicDiscovery,
  ...arabicBrief,
  ...arabicFront,
  ...arabicCatalog,
  ...arabicStages,
  ...arabicInterior,
  ...arabicShowcase,
  ...arabicMenus,
  ...arabicCareers,
  ...arabicOfferScope,
  'Brand & identity': 'العلامة والهوية',
  'Give your team the words, logo and everyday documents to explain what you do and who you serve.':
    'زوّدوا فريقكم بالكلمات والشعار والمستندات التي توضّح عملكم والفئات التي تخدمونها.',
  'Websites, software & spaces': 'المواقع والبرمجيات ومساحات العمل',
  'Make a website easier to use, replace a manual task with software or redesign a shared workspace.':
    'سهّلوا استخدام موقعكم، أو حوّلوا مهمة يدوية إلى إجراء رقمي، أو أعيدوا تصميم مساحة عمل مشتركة.',
  'Installation & training': 'التركيب والتدريب',
  'Already have a system or equipment? We can handle the launch, set it up on site or train your staff.':
    'هل لديكم بالفعل نظام أو معدّات؟ يمكننا تولّي الإطلاق أو التركيب في الموقع أو تدريب فريقكم.',
  Services: 'الخدمات',
  Compare: 'المقارنة',
  'Compare options': 'مقارنة الخيارات',
  'Service planner': 'اختيار الخدمات',
  'Start with the work you need today.': 'ابدؤوا بما تحتاجونه اليوم.',
  'What do you need help with?': 'في أي مجال تحتاجون إلى المساعدة؟',
  'Choose one service or combine several. Open an offer for details, then take your selection into a project brief.':
    'اختاروا خدمة واحدة أو اجمعوا بين عدة خدمات. افتحوا العرض للاطّلاع على التفاصيل ثم أرفقوا اختياركم بطلب المشروع.',
  'Tell us what you already have and where you’d like help. One task or a whole project is welcome.':
    'أخبرونا بما لديكم وما تحتاجون فيه إلى المساعدة. يمكنكم تكليفنا بمهمة واحدة أو بمشروع كامل.',
  'A measured layout and equipment list.': 'مخطّط بالأبعاد وقائمة بالمعدّات.',
  'A practical session and two weeks of support.': 'ورشة تطبيقية وأسبوعان من الدعم.',
  'Test a migration and plan the switch.': 'اختبروا نقل البيانات وخطّطوا للانتقال.',
  'Bring us the part you need help with.': 'كلّفونا بالجزء الذي تحتاجون فيه إلى مساعدة.',
  'You can bring us a first idea, a finished design or equipment that needs installing. We’ll agree on what to keep and where to step in.':
    'يمكنكم البدء بفكرة أو تصميم جاهز أو معدّات تحتاج إلى تركيب. نتّفق معكم على ما نحتفظ به وأين نساعدكم.',
}
// The full story can be a single text node on an interior page.
const story = Object.keys(arabicFront).filter(
  (key) =>
    key.startsWith('A family fills') ||
    key.startsWith('Elcomware is a design') ||
    key.startsWith('Whether you are opening'),
)
if (story.length === 3) arabic[story.join(' ')] = story.map((k) => arabicFront[k]).join('\n\n')
