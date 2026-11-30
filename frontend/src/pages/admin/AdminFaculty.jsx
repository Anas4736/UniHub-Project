import React, { useEffect, useState, useMemo } from 'react'
import {
  Users, Plus, Pencil, Trash2, Search, Filter, X,
  CheckCircle, AlertCircle, Info, Loader2, ArrowUpDown, ArrowUp, ArrowDown
} from 'lucide-react'
import api from '../../api/client'
import { ErrorState, EmptyState, Skeleton, SimulatedNotice, SectionHeader } from '../../components/ui/PageShell'
import styles from './AdminFaculty.module.css'

const FACULTY_ID_REGEX = /^[A-Z0-9_-]{1,20}$/

export default function AdminFaculty() {
  const [facultyList, setFacultyList] = useState([])
  const [loading, setLoading]         = useState(true)
  const [error, setError]             = useState(null)

  /* Feedback banner after CRUD operation */
  const [banner, setBanner] = useState(null) // { type: 'success' | 'error', text: string }

  /* Filters & Sort */
  const [searchTerm, setSearchTerm]     = useState('')
  const [deptFilter, setDeptFilter]     = useState('ALL')
  const [sortField, setSortField]       = useState('FACULTY_ID')
  const [sortAsc, setSortAsc]           = useState(true)

  /* Modal state */
  const [modalMode, setModalMode] = useState(null) // 'add' | 'edit' | 'delete' | null
  const [activeRow, setActiveRow] = useState(null)
  const [formData, setFormData]   = useState({ facultyId: '', facultyName: '', department: '' })
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const load = (preserveBanner = false) => {
    setLoading(true)
    setError(null)
    if (!preserveBanner) setBanner(null)
    api.get('/admin/faculty')
      .then(({ data: res }) => {
        if (res.success && Array.isArray(res.data)) {
          setFacultyList(res.data)
        } else {
          setError(res.message || 'Failed to load faculty directory.')
        }
      })
      .catch(err => {
        setError(err?.response?.data?.message || `Server error: ${err.message}`)
      })
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  /* Department filter options */
  const departments = useMemo(() => {
    return ['ALL', ...new Set(facultyList.map(f => f.DEPARTMENT).filter(Boolean)).values()].sort()
  }, [facultyList])

  /* Filtered & sorted list */
  const filtered = useMemo(() => {
    const q = searchTerm.toLowerCase().trim()
    const list = facultyList.filter(f => {
      const matchSearch = !q ||
        (f.FACULTY_ID && f.FACULTY_ID.toLowerCase().includes(q)) ||
        (f.FACULTY_NAME && f.FACULTY_NAME.toLowerCase().includes(q)) ||
        (f.DEPARTMENT && f.DEPARTMENT.toLowerCase().includes(q))
      const matchDept = deptFilter === 'ALL' || f.DEPARTMENT === deptFilter
      return matchSearch && matchDept
    })

    return [...list].sort((a, b) => {
      const va = a[sortField]
      const vb = b[sortField]
      if (va == null) return 1
      if (vb == null) return -1
      if (typeof va === 'number' && typeof vb === 'number') {
        return sortAsc ? va - vb : vb - va
      }
      return sortAsc ? String(va).localeCompare(String(vb)) : String(vb).localeCompare(String(va))
    })
  }, [facultyList, searchTerm, deptFilter, sortField, sortAsc])

  const handleSort = (field) => {
    if (sortField === field) setSortAsc(!sortAsc)
    else {
      setSortField(field)
      setSortAsc(true)
    }
  }

  /* ── Modal Open/Close Handlers ── */
  const openAddModal = () => {
    setModalMode('add')
    setActiveRow(null)
    setFormData({ facultyId: '', facultyName: '', department: '' })
    setFormError('')
  }

  const openEditModal = (row) => {
    setModalMode('edit')
    setActiveRow(row)
    setFormData({
      facultyId: row.FACULTY_ID,
      facultyName: row.FACULTY_NAME,
      department: row.DEPARTMENT,
    })
    setFormError('')
  }

  const openDeleteModal = (row) => {
    setModalMode('delete')
    setActiveRow(row)
    setFormError('')
  }

  const closeModal = () => {
    if (submitting) return
    setModalMode(null)
    setActiveRow(null)
    setFormError('')
  }

  /* ── Form Validation ── */
  const validateForm = () => {
    const id   = formData.facultyId.trim().toUpperCase()
    const name = formData.facultyName.trim()
    const dept = formData.department.trim()

    if (modalMode === 'add') {
      if (!id) return 'Faculty ID is required.'
      if (!FACULTY_ID_REGEX.test(id)) {
        return 'Faculty ID must be 1–20 uppercase letters, digits, underscores, or hyphens (e.g. F013).'
      }
    }
    if (!name) return 'Faculty name is required.'
    if (name.length > 120) return 'Faculty name must be 120 characters or fewer.'
    if (!dept) return 'Department is required.'
    if (dept.length > 100) return 'Department must be 100 characters or fewer.'
    return ''
  }

  /* ── Submit Create / Update ── */
  const handleSave = async (e) => {
    e.preventDefault()
    if (submitting) return

    const validationMsg = validateForm()
    if (validationMsg) {
      setFormError(validationMsg)
      return
    }

    setSubmitting(true)
    setFormError('')

    try {
      const id   = formData.facultyId.trim().toUpperCase()
      const name = formData.facultyName.trim()
      const dept = formData.department.trim()

      let res
      if (modalMode === 'add') {
        const resp = await api.post('/admin/faculty', {
          facultyId: id,
          facultyName: name,
          department: dept,
        })
        res = resp.data
      } else {
        const resp = await api.patch(`/admin/faculty/${encodeURIComponent(id)}`, {
          facultyName: name,
          department: dept,
        })
        res = resp.data
      }

      if (res?.success) {
        setModalMode(null)
        setActiveRow(null)
        setBanner({
          type: 'success',
          text: res.message || (modalMode === 'add' ? 'Faculty record created.' : 'Faculty record updated.'),
        })
        load(true)
      } else {
        setFormError(res?.message || 'Operation did not succeed.')
      }
    } catch (err) {
      const status = err?.response?.status
      const msg = err?.response?.data?.message
      if (status === 409) {
        setFormError(msg || 'Faculty ID already exists.')
      } else {
        setFormError(msg || `Request failed (${err.message}).`)
      }
    } finally {
      setSubmitting(false)
    }
  }

  /* ── Confirm Delete ── */
  const handleConfirmDelete = async () => {
    if (submitting || !activeRow) return
    setSubmitting(true)
    setFormError('')

    try {
      const resp = await api.delete(`/admin/faculty/${encodeURIComponent(activeRow.FACULTY_ID)}`)
      const res = resp.data
      if (res?.success) {
        setModalMode(null)
        setActiveRow(null)
        setBanner({
          type: 'success',
          text: res.message || `Faculty record ${activeRow.FACULTY_ID} deleted.`,
        })
        load(true)
      } else {
        setFormError(res?.message || 'Could not delete faculty record.')
      }
    } catch (err) {
      const status = err?.response?.status
      const msg = err?.response?.data?.message
      if (status === 409) {
        setFormError(msg || 'Deletion blocked: this faculty record is referenced by teaching assignments or user accounts.')
      } else {
        setFormError(msg || `Delete failed (${err.message}).`)
      }
    } finally {
      setSubmitting(false)
    }
  }

  if (error && !loading) {
    return (
      <div className={styles.page}>
        <ErrorState message={error} onRetry={() => load()} />
      </div>
    )
  }

  return (
    <div className={styles.page}>
      <SectionHeader
        title="Faculty Management"
        subtitle="Manage institutional faculty records stored in the Oracle FACULTY directory."
        action={
          <button type="button" className={styles.addBtn} onClick={openAddModal}>
            <Plus size={16} />
            <span>Add Faculty</span>
          </button>
        }
      />

      {/* Account Provisioning Clarification */}
      <div className={styles.infoNotice}>
        <Info size={16} color="#800020" />
        <span>
          <strong>Directory Scope:</strong> Adding a faculty record inserts a profile into the academic{' '}
          <code>FACULTY</code> table only — it does not automatically create a portal login account. Records linked to
          teaching assignments or portal user accounts cannot be deleted.
        </span>
      </div>

      {/* Operation Feedback Banner */}
      {banner && (
        <div
          className={`${styles.feedbackBanner} ${banner.type === 'success' ? styles.fbSuccess : styles.fbError}`}
          role="status"
        >
          {banner.type === 'success' ? <CheckCircle size={16} /> : <AlertCircle size={16} />}
          <span>{banner.text}</span>
          <button
            type="button"
            className={styles.fbClose}
            onClick={() => setBanner(null)}
            aria-label="Dismiss message"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Search & Filter Toolbar */}
      <div className={styles.toolbarCard}>
        <div className={styles.searchWrap}>
          <Search size={16} className={styles.searchIcon} />
          <input
            type="text"
            className={styles.searchInput}
            placeholder="Search by faculty ID, name, or department…"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
          />
        </div>

        <div className={styles.filterGroup}>
          <Filter size={14} color="#6B7280" />
          <select
            className={styles.select}
            value={deptFilter}
            onChange={e => setDeptFilter(e.target.value)}
            aria-label="Filter by department"
          >
            {departments.map(d => (
              <option key={d} value={d}>{d === 'ALL' ? 'All Departments' : d}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Faculty Table */}
      <div className={styles.tableCard}>
        <div className={styles.tableMeta}>
          <span className={styles.metaText}>
            Showing <strong>{filtered.length}</strong> of <strong>{facultyList.length}</strong> faculty record{facultyList.length !== 1 ? 's' : ''}
          </span>
        </div>

        {loading ? (
          <div style={{ padding: 20 }}>
            {[...Array(5)].map((_, i) => <Skeleton key={i} height={44} style={{ marginBottom: 8 }} />)}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon="👩‍🏫"
            title="No faculty records found"
            message={facultyList.length === 0 ? 'No faculty members found in the directory.' : 'No faculty records match your search or department filter.'}
          />
        ) : (
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <SortHeader label="Faculty ID" field="FACULTY_ID" sortField={sortField} sortAsc={sortAsc} onSort={handleSort} />
                  <SortHeader label="Faculty Name" field="FACULTY_NAME" sortField={sortField} sortAsc={sortAsc} onSort={handleSort} />
                  <SortHeader label="Department" field="DEPARTMENT" sortField={sortField} sortAsc={sortAsc} onSort={handleSort} />
                  <SortHeader label="Assigned Offerings" field="OFFERING_COUNT" sortField={sortField} sortAsc={sortAsc} onSort={handleSort} />
                  <th className={styles.actionsHeader}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(f => (
                  <tr key={f.FACULTY_ID}>
                    <td className={styles.monoId}>{f.FACULTY_ID}</td>
                    <td className={styles.nameCell}>{f.FACULTY_NAME}</td>
                    <td><span className={styles.deptBadge}>{f.DEPARTMENT}</span></td>
                    <td>
                      <span className={`${styles.offeringCount} ${f.OFFERING_COUNT > 0 ? styles.offeringActive : styles.offeringZero}`}>
                        {f.OFFERING_COUNT} offering{f.OFFERING_COUNT !== 1 ? 's' : ''}
                      </span>
                    </td>
                    <td className={styles.actionsCell}>
                      <button
                        type="button"
                        className={styles.editBtn}
                        onClick={() => openEditModal(f)}
                        title={`Edit ${f.FACULTY_NAME}`}
                        aria-label={`Edit ${f.FACULTY_NAME}`}
                      >
                        <Pencil size={14} />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        className={styles.deleteBtn}
                        onClick={() => openDeleteModal(f)}
                        title={`Delete ${f.FACULTY_NAME}`}
                        aria-label={`Delete ${f.FACULTY_NAME}`}
                      >
                        <Trash2 size={14} />
                        <span>Delete</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── Add / Edit Modal ── */}
      {(modalMode === 'add' || modalMode === 'edit') && (
        <div className={styles.modalBackdrop} role="dialog" aria-modal="true" aria-labelledby="faculty-modal-title">
          <div className={styles.modal}>
            <div className={styles.modalHeader}>
              <h3 id="faculty-modal-title" className={styles.modalTitle}>
                {modalMode === 'add' ? 'Add New Faculty Record' : `Edit Faculty · ${activeRow?.FACULTY_ID}`}
              </h3>
              <button
                type="button"
                className={styles.modalClose}
                onClick={closeModal}
                disabled={submitting}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSave} className={styles.modalForm} noValidate>
              {formError && (
                <div className={styles.modalError} role="alert">
                  <AlertCircle size={15} />
                  <span>{formError}</span>
                </div>
              )}

              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel} htmlFor="facultyId">
                  Faculty ID <span className={styles.req}>*</span>
                </label>
                <input
                  id="facultyId"
                  type="text"
                  className={styles.input}
                  placeholder="e.g. F013"
                  value={formData.facultyId}
                  onChange={e => setFormData(d => ({ ...d, facultyId: e.target.value.toUpperCase() }))}
                  disabled={modalMode === 'edit' || submitting}
                  maxLength={20}
                  required
                />
                <span className={styles.fieldHint}>
                  {modalMode === 'add'
                    ? '1–20 uppercase letters, digits, underscores, or hyphens. Does not create a login user.'
                    : 'Faculty ID is the primary key and cannot be modified.'}
                </span>
              </div>

              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel} htmlFor="facultyName">
                  Faculty Name <span className={styles.req}>*</span>
                </label>
                <input
                  id="facultyName"
                  type="text"
                  className={styles.input}
                  placeholder="e.g. Dr. Ananya Verma"
                  value={formData.facultyName}
                  onChange={e => setFormData(d => ({ ...d, facultyName: e.target.value }))}
                  disabled={submitting}
                  maxLength={120}
                  required
                />
              </div>

              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel} htmlFor="department">
                  Department <span className={styles.req}>*</span>
                </label>
                <input
                  id="department"
                  type="text"
                  className={styles.input}
                  placeholder="e.g. CSE"
                  value={formData.department}
                  onChange={e => setFormData(d => ({ ...d, department: e.target.value }))}
                  disabled={submitting}
                  maxLength={100}
                  required
                />
              </div>

              <div className={styles.modalActions}>
                <button
                  type="button"
                  className={styles.cancelBtn}
                  onClick={closeModal}
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={styles.submitBtn}
                  disabled={submitting}
                >
                  {submitting ? (
                    <>
                      <Loader2 size={15} className={styles.spin} />
                      <span>{modalMode === 'add' ? 'Creating…' : 'Updating…'}</span>
                    </>
                  ) : (
                    <span>{modalMode === 'add' ? 'Create Faculty Record' : 'Save Changes'}</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Delete Confirmation Modal ── */}
      {modalMode === 'delete' && activeRow && (
        <div className={styles.modalBackdrop} role="dialog" aria-modal="true" aria-labelledby="delete-modal-title">
          <div className={styles.modal}>
            <div className={styles.modalHeader}>
              <h3 id="delete-modal-title" className={styles.modalTitle}>Confirm Faculty Deletion</h3>
              <button
                type="button"
                className={styles.modalClose}
                onClick={closeModal}
                disabled={submitting}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            <div className={styles.modalBody}>
              {formError && (
                <div className={styles.modalError} role="alert">
                  <AlertCircle size={15} />
                  <span>{formError}</span>
                </div>
              )}

              <p className={styles.confirmText}>
                Are you sure you want to permanently delete faculty record{' '}
                <strong>{activeRow.FACULTY_ID}</strong> ({activeRow.FACULTY_NAME} · {activeRow.DEPARTMENT})?
              </p>

              {activeRow.OFFERING_COUNT > 0 && (
                <div className={styles.modalWarn}>
                  <AlertCircle size={15} />
                  <span>
                    This faculty member currently has <strong>{activeRow.OFFERING_COUNT}</strong> active teaching
                    assignment(s). Oracle foreign-key constraints will block deletion if referenced.
                  </span>
                </div>
              )}

              <div className={styles.modalActions}>
                <button
                  type="button"
                  className={styles.cancelBtn}
                  onClick={closeModal}
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className={styles.confirmDeleteBtn}
                  onClick={handleConfirmDelete}
                  disabled={submitting}
                >
                  {submitting ? (
                    <>
                      <Loader2 size={15} className={styles.spin} />
                      <span>Deleting…</span>
                    </>
                  ) : (
                    <>
                      <Trash2 size={15} />
                      <span>Delete Record</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <SimulatedNotice />
    </div>
  )
}

function SortHeader({ label, field, sortField, sortAsc, onSort }) {
  const active = sortField === field
  return (
    <th onClick={() => onSort(field)} className={styles.sortableTh}>
      <div className={styles.thContent}>
        <span>{label}</span>
        {active
          ? (sortAsc ? <ArrowUp size={13} /> : <ArrowDown size={13} />)
          : <ArrowUpDown size={13} className={styles.faintIcon} />}
      </div>
    </th>
  )
}
