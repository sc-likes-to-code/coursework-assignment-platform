const router = require('express').Router();
const c = require('../controllers/groupController');
const validate = require('../middleware/validate');

router.get('/', c.listMine);
router.post('/', validate(c.createSchema), c.create);
router.get('/:id', validate(c.idParam, 'params'), c.getOne);
router.post('/:id/members', validate(c.idParam, 'params'), validate(c.addMemberSchema), c.addMember);
router.delete('/:id/members/:userId', validate(c.memberParams, 'params'), c.removeMember);

module.exports = router;
