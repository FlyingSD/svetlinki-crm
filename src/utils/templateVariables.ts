/**
 * Template variable rendering utilities
 *
 * This module provides functions to render templates with variable substitution.
 * Variables are denoted by {variableName} in the template text.
 */

/**
 * Renders a template by replacing variables with their values
 *
 * @param templateText - Template text with variables in {variableName} format
 * @param variables - Object containing variable names and their values
 * @returns Rendered template with variables substituted
 *
 * @example
 * ```ts
 * const template = 'Hello {name}, your balance is {amount} lv.'
 * const rendered = renderTemplate(template, { name: 'Ivan', amount: '80.00' })
 * // Returns: 'Hello Ivan, your balance is 80.00 lv.'
 * ```
 */
export function renderTemplate(
  templateText: string,
  variables: Record<string, any>
): string {
  let result = templateText

  // Replace each variable in the template
  for (const [key, value] of Object.entries(variables)) {
    const placeholder = `{${key}}`
    const regex = new RegExp(placeholder.replace(/[{}]/g, '\\$&'), 'g')
    result = result.replace(regex, String(value ?? ''))
  }

  return result
}
