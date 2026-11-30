import React from 'react'
import SqlCopilot from '../../components/copilot/SqlCopilot'

const FACULTY_EXAMPLES = [
  'Show students with attendance below 75%.',
  'Show students with MST marks above 20.',
  'Find students with attendance below 75% and MST marks above 20.',
  'Show the top five students by MST marks.',
  'Compare attendance across my assigned subgroups.',
  'Show students in 1MC3 with attendance below 75%.',
]

export default function FacultyAiCopilot() {
  return (
    <SqlCopilot
      role="FACULTY"
      title="Faculty AI SQL Copilot"
      subtitle="Query student attendance, MST marks, and subgroup benchmarks across your assigned course offerings using natural language."
      examples={FACULTY_EXAMPLES}
    />
  )
}
