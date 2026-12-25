const router = require('express').Router();
const c = require('../controllers/groupController');
const validate = require('../middleware/validate');
const { idParam } = require('../utils/schemas');

const withId = validate(idParam, 'params');

router.get('/', c.listMine);
router.post('/:id/members', withId, validate(c.memberBody), c.addMember);
router.delete('/:id/members/:studentId', validate(c.memberParams, 'params'), c.removeMember);
router.put('/:id/leader', withId, validate(c.leaderBody), c.changeLeader);

module.exports = router;
