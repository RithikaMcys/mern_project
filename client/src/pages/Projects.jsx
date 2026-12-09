
import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  Plus,
  FolderKanban,
  Calendar,
  Users,
  Pencil,
  Trash2,
  X,
  BrainCircuit,
  Sparkles,
  ChevronDown
} from "lucide-react";

import API from "../services/api";
import { getAuthUser } from "../services/authStorage";
import ImageUpload from "../components/ImageUpload";
import "./Projects.css";

const emptyForm = {
  name: "",
  description: "",
  startDate: "",
  dueDate: "",
  status: "Pending",
  priority: "Medium",
  progress: 0,
  members: []
};

export default function Projects() {
  const currentUser = getAuthUser() || {};
  const isAdmin = currentUser.role === "admin";
  const [projects, setProjects] = useState([]);
  const [members, setMembers] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [memberDropdownOpen, setMemberDropdownOpen] = useState(false);

  const [selectedImage, setSelectedImage] = useState(null);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [aiProject, setAiProject] = useState(null);
  const [aiInsights, setAiInsights] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");
  const memberDropdownRef = useRef(null);

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (!memberDropdownOpen) return undefined;

    const closeDropdown = (event) => {
      if (!memberDropdownRef.current?.contains(event.target)) {
        setMemberDropdownOpen(false);
      }
    };

    document.addEventListener("mousedown", closeDropdown);
    return () => document.removeEventListener("mousedown", closeDropdown);
  }, [memberDropdownOpen]);

  // LOAD PROJECTS AND TEAM MEMBERS
  const loadData = async () => {
    try {
      setLoading(true);
      setError("");

      const [projectResponse, memberResponse] =
        await Promise.all([
          API.get("/projects"),
          isAdmin ? API.get("/team") : Promise.resolve({ data: { members: [] } })
        ]);

      setProjects(projectResponse.data.projects || []);
      setMembers(memberResponse.data.members || []);

    } catch (err) {
      console.error("Load projects error:", err);

      setError(
        err.response?.data?.message ||
        "Unable to load projects."
      );
    } finally {
      setLoading(false);
    }
  };

  // UPDATE FORM FIELDS
  const updateField = (event) => {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value
    }));
  };

  // SELECT TEAM MEMBERS
  const toggleMember = (memberId) => {
    setForm((current) => ({
      ...current,
      members: current.members.includes(memberId)
        ? current.members.filter((id) => id !== memberId)
        : [...current.members, memberId]
    }));
  };

  // OPEN CREATE PROJECT FORM
  const openAddForm = () => {
    setEditingId(null);
    setForm({ ...emptyForm });
    setSelectedImage(null);
    setMemberDropdownOpen(false);
    setError("");
    setShowForm(true);
  };

  // OPEN EDIT PROJECT FORM
  const openEditForm = (project) => {
    setEditingId(project._id);

    setForm({
      name: project.name || "",
      description: project.description || "",
      startDate: project.startDate
        ? project.startDate.substring(0, 10)
        : "",
      dueDate: project.dueDate
        ? project.dueDate.substring(0, 10)
        : "",
      status: project.status || "Pending",
      priority: project.priority || "Medium",
      progress: project.progress ?? 0,
      members: (project.members || []).map(
        (member) => member._id || member
      )
    });

    setSelectedImage(null);
    setMemberDropdownOpen(false);
    setError("");
    setShowForm(true);
  };

  // CLOSE FORM
  const closeForm = () => {
    setShowForm(false);
    setEditingId(null);
    setForm({ ...emptyForm });
    setSelectedImage(null);
    setMemberDropdownOpen(false);
    setError("");
  };

  // CREATE OR UPDATE PROJECT AND UPLOAD IMAGE
  const saveProject = async (event) => {
    event.preventDefault();

    if (isAdmin) {
      if (!form.name.trim()) {
        setError("Project name is required.");
        return;
      }

      if (
        form.startDate &&
        form.dueDate &&
        form.dueDate < form.startDate
      ) {
        setError("Due date cannot be before start date.");
        return;
      }
    } else if (!editingId) {
      setError("Members can only update the stage of assigned projects.");
      return;
    }

    try {
      setSaving(true);
      setError("");

      let projectId;

      if (isAdmin) {
        const projectData = {
          ...form,
          name: form.name.trim(),
          progress: Number(form.progress)
        };

        if (editingId) {
          const response = await API.put(`/projects/${editingId}`, projectData);
          projectId = editingId;
          if (response.data.activityWarning) {
            window.alert(response.data.activityWarning);
          }
        } else {
          const response = await API.post("/projects", projectData);
          projectId = response.data.project._id;
          setEditingId(projectId);
          if (response.data.activityWarning) {
            window.alert(response.data.activityWarning);
          }
        }
      } else {
        projectId = editingId;
        const response = await API.put(`/projects/${projectId}`, {
          status: form.status
        });
        if (response.data.activityWarning) {
          window.alert(response.data.activityWarning);
        }
      }

      // UPLOAD IMAGE AND SAVE URL IN MONGODB
      if (isAdmin && selectedImage) {
        const formData = new FormData();

        formData.append("image", selectedImage);
        formData.append("projectId", projectId);

        const uploadResponse = await API.post(
          "/upload",
          formData
        );

        if (!uploadResponse.data.imageUrl) {
          throw new Error("Image upload did not return a Cloudinary URL.");
        }
      }

      // CLOSE FORM AND RELOAD PROJECTS
      closeForm();
      await loadData();

    } catch (err) {
      console.error("Save project error:", err);

      setError(
        err.response?.data?.message ||
        "Unable to save project or upload image."
      );
    } finally {
      setSaving(false);
    }
  };

  // DELETE PROJECT
  const deleteProject = async (projectId) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this project?"
    );

    if (!confirmed) return;

    try {
      await API.delete(`/projects/${projectId}`);
      await loadData();

    } catch (err) {
      alert(
        err.response?.data?.message ||
        "Unable to delete project."
      );
    }
  };

  const generateInsights = async (project) => {
    setAiProject(project);
    setAiInsights("");
    setAiError("");
    setAiLoading(true);

    try {
      const response = await API.post(`/ai/${project._id}/insights`);
      setAiInsights(response.data.insights || "");
    } catch (err) {
      setAiError(
        err.response?.data?.message ||
        "Unable to generate AI insights."
      );
    } finally {
      setAiLoading(false);
    }
  };

  const closeInsights = () => {
    setAiProject(null);
    setAiInsights("");
    setAiError("");
  };

  const assignableMembers = members.filter(
    (member) => member.role === "member" && member.isActive
  );
  const selectedMemberNames = assignableMembers
    .filter((member) => form.members.includes(member._id))
    .map((member) => member.name);

  return (
    <div className="projects-page">

      {/* HEADER */}
      <header className="projects-header">
        <div>
          <Link to="/dashboard" className="projects-back">
            <ArrowLeft size={17} /> Dashboard
          </Link>

          <h1>Projects</h1>
          <p>Plan, organize and manage your team projects.</p>
        </div>

        {isAdmin && (
          <button
            className="project-add-button"
            onClick={openAddForm}
          >
            <Plus size={18} /> Create Project
          </button>
        )}
      </header>

      {error && !showForm && (
        <div className="project-error">{error}</div>
      )}

      {/* PROJECT LIST */}
      {loading ? (
        <div className="project-empty">
          Loading projects...
        </div>
      ) : projects.length === 0 ? (
        <div className="project-empty">
          <FolderKanban size={48} />
          <h2>{isAdmin ? "No Projects Yet" : "No Projects Assigned"}</h2>
          <p>
            {isAdmin
              ? "Create your first project to get started."
              : "Projects assigned to you will appear here."}
          </p>

          {isAdmin && (
            <button
              className="project-add-button"
              onClick={openAddForm}
            >
              <Plus size={18} /> Create First Project
            </button>
          )}
        </div>
      ) : (
        <div className="projects-grid">
          {projects.map((project) => (
            <article
              className="project-card"
              key={project._id}
            >

              {project.imageUrl && (
                <img
                  src={project.imageUrl}
                  alt={project.name}
                  className="project-card-image"
                />
              )}

              <div className="project-card-top">
                <FolderKanban size={26} />

                <div className="project-card-actions">
                  {isAdmin ? (
                    <>
                      <button
                        type="button"
                        title="Edit project"
                        onClick={() => openEditForm(project)}
                      >
                        <Pencil size={17} />
                      </button>
                      <button
                        type="button"
                        title="Delete project"
                        onClick={() => deleteProject(project._id)}
                      >
                        <Trash2 size={17} />
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="project-stage-button"
                      title="Update project stage"
                      onClick={() => openEditForm(project)}
                    >
                      Update Stage <Pencil size={15} />
                    </button>
                  )}
                </div>
              </div>

              <h2>{project.name}</h2>

              <p>
                {project.description || "No description provided."}
              </p>

              <div className="project-details">
                <span>{project.status}</span>
                <span>{project.priority} Priority</span>
              </div>

              <div className="project-progress">
                <div>
                  <span>Progress</span>
                  <strong>
                    {project.status === "Completed" ? 100 : project.progress}%
                  </strong>
                </div>

                <div className="project-progress-track">
                  <div
                    className="project-progress-fill"
                    style={{
                      width: `${project.status === "Completed" ? 100 : project.progress}%`
                    }}
                  />
                </div>
              </div>

              <div className="project-footer">
                <span>
                  <Users size={15} />
                  {(project.members || []).length} Members
                </span>

                <span>
                  <Calendar size={15} />
                  {project.dueDate
                    ? new Date(project.dueDate).toLocaleDateString()
                    : "No due date"}
                </span>
              </div>

              {isAdmin && (
                <p className="project-assignees">
                  Assigned to: {(project.members || []).length
                    ? project.members.map((member) => member.name).join(", ")
                    : "No members assigned"}
                </p>
              )}

              <button
                type="button"
                className="project-ai-button"
                onClick={() => generateInsights(project)}
              >
                <BrainCircuit size={16} />
                Generate AI Insights
              </button>

            </article>
          ))}
        </div>
      )}

      {aiProject && (
        <div className="project-modal-overlay">
          <div className="project-modal ai-insights-modal">
            <div className="project-modal-header">
              <div>
                <span>AI PROJECT ANALYSIS</span>
                <h2>{aiProject.name}</h2>
              </div>
              <button type="button" onClick={closeInsights}>
                <X size={20} />
              </button>
            </div>

            {aiLoading ? (
              <div className="ai-insights-loading">
                <Sparkles size={24} />
                Analyzing project tasks and risks...
              </div>
            ) : aiError ? (
              <p className="project-error">{aiError}</p>
            ) : (
              <div className="ai-insights-content">
                {aiInsights
                  .split("\n")
                  .filter((line) => line.trim())
                  .map((line, index) => (
                    <p key={`${line}-${index}`}>{line}</p>
                  ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* CREATE / EDIT PROJECT MODAL */}
      {showForm && (
        <div className="project-modal-overlay">
          <div className="project-modal">

            <div className="project-modal-header">
              <div>
                <span>{isAdmin ? "PROJECT MANAGEMENT" : "PROJECT STAGE"}</span>

                <h2>
                  {!isAdmin
                    ? "Update Project Stage"
                    : editingId
                      ? "Edit Project"
                      : "Create Project"}
                </h2>
              </div>

              <button
                type="button"
                onClick={closeForm}
                disabled={saving}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={saveProject}>

              {isAdmin && (
                <>
                  <label>Project Name</label>
                  <input
                    name="name"
                    value={form.name}
                    onChange={updateField}
                    placeholder="Enter project name"
                    required
                  />

                  <label>Project Description</label>
                  <textarea
                    name="description"
                    value={form.description}
                    onChange={updateField}
                    placeholder="Describe your project"
                    rows="3"
                  />

                  <ImageUpload onFileSelected={setSelectedImage} />

                  <div className="project-form-row">
                    <div>
                      <label>Start Date</label>
                      <input
                        type="date"
                        name="startDate"
                        value={form.startDate}
                        onChange={updateField}
                      />
                    </div>

                    <div>
                      <label>Due Date</label>
                      <input
                        type="date"
                        name="dueDate"
                        value={form.dueDate}
                        onChange={updateField}
                        min={form.startDate || undefined}
                      />
                    </div>
                  </div>
                </>
              )}

              {isAdmin ? (
                <div className="project-form-row">
                  <div>
                    <label>Project Status</label>
                    <select
                      name="status"
                      value={form.status}
                      onChange={updateField}
                    >
                      <option>Pending</option>
                      <option>In Progress</option>
                      <option>Completed</option>
                    </select>
                  </div>

                  <div>
                    <label>Project Priority</label>
                    <select
                      name="priority"
                      value={form.priority}
                      onChange={updateField}
                    >
                      <option>Low</option>
                      <option>Medium</option>
                      <option>High</option>
                    </select>
                  </div>
                </div>
              ) : (
                <>
                  <label htmlFor="project-status">Project Stage</label>
                  <select
                    id="project-status"
                    name="status"
                    value={form.status}
                    onChange={updateField}
                  >
                    <option>Pending</option>
                    <option>In Progress</option>
                    <option>Completed</option>
                  </select>
                </>
              )}

              {isAdmin && (
                <>
                  <label id="project-members-label">Assign Members</label>
                  <div
                    className="project-member-picker"
                    ref={memberDropdownRef}
                  >
                    <button
                      type="button"
                      className="project-member-dropdown-trigger"
                      aria-labelledby="project-members-label"
                      aria-expanded={memberDropdownOpen}
                      aria-controls="project-member-options"
                      onClick={() =>
                        setMemberDropdownOpen((open) => !open)
                      }
                    >
                      <span>
                        {selectedMemberNames.length
                          ? selectedMemberNames.join(", ")
                          : "Select team members"}
                      </span>
                      <ChevronDown size={17} />
                    </button>

                    {memberDropdownOpen && (
                      <div
                        id="project-member-options"
                        className="project-member-options"
                        role="group"
                        aria-labelledby="project-members-label"
                      >
                        {assignableMembers.length ? (
                          assignableMembers.map((member) => (
                            <label
                              className="project-member-option"
                              key={member._id}
                            >
                              <input
                                type="checkbox"
                                checked={form.members.includes(member._id)}
                                onChange={() => toggleMember(member._id)}
                              />
                              <span>
                                {member.name} ({member.email})
                              </span>
                            </label>
                          ))
                        ) : (
                          <p className="project-member-empty">
                            No active members available.
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                  <small>Select one or more active team members.</small>
                </>
              )}

              {isAdmin && (
                <>
                  <label>
                    Project Progress: {form.progress}%
                  </label>
                  <input
                    type="range"
                    name="progress"
                    min="0"
                    max="100"
                    value={form.progress}
                    onChange={updateField}
                  />
                </>
              )}

              {error && (
                <p className="project-error">{error}</p>
              )}

              <div className="project-form-actions">
                <button
                  type="button"
                  className="project-cancel-button"
                  onClick={closeForm}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="project-save-button"
                  disabled={saving}
                >
                  {saving
                    ? "Saving..."
                    : !isAdmin
                      ? "Save Stage"
                      : editingId
                      ? "Update Project"
                      : "Save Project"}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

    </div>
  );
}
