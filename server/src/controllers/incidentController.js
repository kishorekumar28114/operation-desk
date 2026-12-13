const incidentService = require("../services/incidentService");

async function create(req, res) {
  const incident = await incidentService.createIncident(req.validated.body, req.user);
  return res.status(201).json({ success: true, data: { incident } });
}

async function list(req, res) {
  const result = await incidentService.listIncidents(req.validated.query, req.user);
  return res.status(200).json({ success: true, data: result });
}

async function get(req, res) {
  const incident = await incidentService.getIncident(req.params.id, req.user);
  return res.status(200).json({ success: true, data: { incident } });
}

async function update(req, res) {
  const incident = await incidentService.updateIncident(
    req.params.id,
    req.validated.body,
    req.user,
  );
  return res.status(200).json({ success: true, data: { incident } });
}

async function assign(req, res) {
  const incident = await incidentService.assignIncident(
    req.params.id,
    req.validated.body.assigneeId,
    req.user,
  );
  return res.status(200).json({ success: true, data: { incident } });
}

async function updateStatus(req, res) {
  const incident = await incidentService.updateIncidentStatus(
    req.params.id,
    req.validated.body,
    req.user,
  );
  return res.status(200).json({ success: true, data: { incident } });
}

async function addComment(req, res) {
  const comment = await incidentService.addIncidentComment(
    req.params.id,
    req.validated.body.body,
    req.user,
  );
  return res.status(201).json({ success: true, data: { comment } });
}

async function listComments(req, res) {
  const comments = await incidentService.listIncidentComments(req.params.id, req.user);
  return res.status(200).json({ success: true, data: { comments } });
}

module.exports = {
  addComment,
  assign,
  create,
  get,
  list,
  listComments,
  update,
  updateStatus,
};
