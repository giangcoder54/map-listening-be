import { registerAdminLinesRoutes } from '../../../extensions/custom/src/v1/adminLinesRoutes';
import { registerAdminIntensiveRoutes } from '../../../extensions/custom/src/v1/adminIntensiveRoutes';
import { registerIntensiveRoutes } from '../../../extensions/custom/src/v1/intensiveRoutes';
import { registerExtensiveRoutes } from '../../../extensions/custom/src/v1/extensiveRoutes';
import { registerWordsRoutes } from '../../../extensions/custom/src/v1/wordsRoutes';
import { registerLevelRoutes } from '../../../extensions/custom/src/v1/levelRoutes';
import { registerAdminPracticeRoutes } from '../../../extensions/custom/src/v1/adminPracticeRoutes';
import { registerRunPracticeRoutes } from '../../../extensions/custom/src/v1/runPracticeRoutes';
import { registerRunLessonRoutes } from '../../../extensions/custom/src/v1/runLessonRoutes';
import { registerAdminTestRoutes } from '../../../extensions/custom/src/v1/adminTestRoutes';
import { registerAdminExtensiveRoutes } from '../../../extensions/custom/src/v1/adminExtensiveRoutes';
import { staffRole } from '../../../extensions/custom/src/lib/staff';
import { registerAdminLibraryRoutes } from '../../../extensions/custom/src/v1/adminLibraryRoutes';
import { registerAdminVideoUsageRoutes } from '../../../extensions/custom/src/v1/adminVideoUsageRoutes';
import { registerReviewRoutes } from '../../../extensions/custom/src/v1/reviewRoutes';
import { registerFeedbackRoutes } from '../../../extensions/custom/src/v1/feedbackRoutes';

// Load real application route handlers without registering billing, outbound integrations or scheduled hooks.
function register(router: any, context: any) {
    router.get('/admin/me', (req: any, res: any) => { const role = staffRole(req.accountability); res.json({ success: true, data: { admin: role === 'admin', role } }); });
    registerAdminLinesRoutes(router, context);
    registerAdminIntensiveRoutes(router, context);
    registerIntensiveRoutes(router, context);
    registerExtensiveRoutes(router, context);
    registerLevelRoutes(router, context);
    registerWordsRoutes(router, context);
    registerAdminPracticeRoutes(router, context);
    registerRunPracticeRoutes(router, context);
    registerRunLessonRoutes(router, context);
    registerAdminTestRoutes(router, context);
    registerAdminExtensiveRoutes(router, context);
    registerFeedbackRoutes(router, context);
    registerReviewRoutes(router, context);
    registerAdminVideoUsageRoutes(router, context);
    registerAdminLibraryRoutes(router, context);
}

export default { id: 'v1', handler: register };
