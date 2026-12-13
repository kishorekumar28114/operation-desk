const changeService = require("../services/changeService");

async function submit(req, res) {
  const change = await changeService.submitChange(req.validated.body, req.user);
  return res.status(201).json({ success: true, data: { change } });
}

async function list(req, res) {
  const result = await changeService.listChanges(req.validated.query, req.user);
  return res.status(200).json({ success: true, data: result });
}

async function get(req, res) {
  const change = await changeService.getChange(req.params.id, req.user);
  return res.status(200).json({ success: true, data: { change } });
}

async function history(req, res) {
  const history = await changeService.getChangeHistory(req.params.id, req.user);
  return res.status(200).json({ success: true, data: { history } });
}

async function review(req, res) {
  const change = await changeService.reviewChange(
    req.params.id,
    req.validated.body,
    req.user,
  );
  return res.status(200).json({ success: true, data: { change } });
}

module.exports = { get, history, list, review, submit };
