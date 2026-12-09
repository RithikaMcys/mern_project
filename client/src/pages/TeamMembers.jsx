
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
    Users,
    FolderKanban,
    Pencil,
    Save,
    X,
    UserCheck,
    UserX
} from "lucide-react";
import API from "../services/api";
import "./TeamMembers.css";

export default function TeamMembers() {
    const [members, setMembers] = useState([]);
    const [projects, setProjects] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [editingId, setEditingId] = useState(null);
    const [editForm, setEditForm] = useState({ name: "", email: "" });
    const [savingMember, setSavingMember] = useState(false);

    useEffect(() => {
        fetchTeamData();
    }, []);

    const fetchTeamData = async () => {
        try {
            setLoading(true);
            setError("");

            const [memberResponse, projectResponse] =
                await Promise.all([
                    API.get("/team"),
                    API.get("/projects")
                ]);

            setMembers(memberResponse.data.members || []);
            setProjects(projectResponse.data.projects || []);

        } catch (err) {
            console.error("Team data error:", err);

            setError(
                err.response?.data?.message ||
                "Unable to load team information."
            );
        } finally {
            setLoading(false);
        }
    };

    const getMemberProjects = (memberId) => {
        return projects.filter((project) =>
            (project.members || []).some((member) => {
                const id =
                    typeof member === "string"
                        ? member
                        : member._id;

                return id === memberId;
            })
        );
    };

    const startEditing = (member) => {
        setEditingId(member._id);
        setEditForm({ name: member.name, email: member.email });
    };

    const saveMember = async (event) => {
        event.preventDefault();
        if (!editingId) return;

        try {
            setSavingMember(true);
            const response = await API.patch(`/team/${editingId}`, editForm);
            setMembers((current) => current.map((member) =>
                member._id === editingId
                    ? { ...member, ...response.data.member }
                    : member
            ));
            setEditingId(null);
            if (response.data.activityWarning) {
                window.alert(response.data.activityWarning);
            }
        } catch (err) {
            console.error("Update team member error:", err);
            setError(
                err.response?.data?.message ||
                "Unable to update this team member."
            );
        } finally {
            setSavingMember(false);
        }
    };

    const toggleMemberActive = async (member) => {
        try {
            const response = await API.patch(`/team/${member._id}`, {
                isActive: !member.isActive
            });
            setMembers((current) => current.map((item) =>
                item._id === member._id
                    ? { ...item, ...response.data.member }
                    : item
            ));
            if (response.data.activityWarning) {
                window.alert(response.data.activityWarning);
            }
        } catch (err) {
            console.error("Change team member status error:", err);
            setError(
                err.response?.data?.message ||
                "Unable to change this member's status."
            );
        }
    };

    return (
        <div className="team-page">

            <div className="team-header">
                <div>
                    <Link to="/dashboard" className="team-back">
                        ← Back to Dashboard
                    </Link>

                    <h1>Team Members</h1>
                    <p>Manage and view your registered team members.</p>
                </div>

                <div className="team-count">
                    <span>Total Members</span>
                    <h2>{members.length}</h2>
                </div>
            </div>

            {loading ? (
                <div className="team-message">
                    Loading team members...
                </div>
            ) : error ? (
                <div className="team-error">
                    {error}
                    <button onClick={fetchTeamData}>
                        Try Again
                    </button>
                </div>
            ) : members.length === 0 ? (
                <div className="team-empty">
                    <h2>No Team Members Found</h2>
                    <p>Registered users will appear here.</p>
                </div>
            ) : (
                <div className="team-grid">

                    {members.map((member) => {
                        const assignedProjects =
                            getMemberProjects(member._id);

                        return (
                            <div className="team-card" key={member._id}>

                                <div className="team-avatar">
                                    {member.name?.charAt(0).toUpperCase() || "U"}
                                </div>

                                <div className="team-info">
                                    {editingId === member._id ? (
                                        <form
                                            className="team-member-edit-form"
                                            onSubmit={saveMember}
                                        >
                                            <input
                                                aria-label="Member name"
                                                value={editForm.name}
                                                onChange={(event) => setEditForm(
                                                    (current) => ({
                                                        ...current,
                                                        name: event.target.value
                                                    })
                                                )}
                                                required
                                            />
                                            <input
                                                aria-label="Member email"
                                                type="email"
                                                value={editForm.email}
                                                onChange={(event) => setEditForm(
                                                    (current) => ({
                                                        ...current,
                                                        email: event.target.value
                                                    })
                                                )}
                                                required
                                            />
                                            <button type="submit" disabled={savingMember}>
                                                <Save size={15} /> Save
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setEditingId(null)}
                                            >
                                                <X size={15} /> Cancel
                                            </button>
                                        </form>
                                    ) : (
                                        <>
                                            <h3>{member.name || "Unnamed User"}</h3>
                                            <p>{member.email}</p>
                                        </>
                                    )}

                                    <span className="team-role">
                                        {member.role || "Team Member"}
                                    </span>
                                    <span className={`team-member-status${member.isActive ? " is-active" : " is-inactive"}`}>
                                        {member.isActive ? "Active" : "Inactive"}
                                    </span>
                                    <div className="team-member-actions">
                                        {editingId !== member._id && (
                                            <button
                                                type="button"
                                                onClick={() => startEditing(member)}
                                            >
                                                <Pencil size={15} /> Edit
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => toggleMemberActive(member)}
                                        >
                                            {member.isActive
                                                ? <><UserX size={15} /> Deactivate</>
                                                : <><UserCheck size={15} /> Activate</>}
                                        </button>
                                    </div>
                                </div>

                                <div className="team-project-section">

                                    <div className="team-project-heading">
                                        <FolderKanban size={17} />

                                        <strong>
                                            Assigned Projects
                                        </strong>

                                        <span>
                                            {assignedProjects.length}
                                        </span>
                                    </div>

                                    {assignedProjects.length === 0 ? (
                                        <p className="team-no-projects">
                                            No projects assigned yet.
                                        </p>
                                    ) : (
                                        <ul className="team-project-list">
                                            {assignedProjects.map((project) => (
                                                <li key={project._id}>
                                                    <span>
                                                        {project.name}
                                                    </span>

                                                    <small>
                                                        {project.status}
                                                    </small>
                                                </li>
                                            ))}
                                        </ul>
                                    )}

                                </div>

                            </div>
                        );
                    })}

                </div>
            )}

        </div>
    );
}
