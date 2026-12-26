/** A dish's ingredient list, folded away until wanted. */
export function Ingredients({ title, items }: { title: string; items: string[] }) {
  return (
    <details className="ingredients">
      <summary>{title}</summary>
      <ul>
        {items.map((item, i) => (
          <li key={i}>{item}</li>
        ))}
      </ul>
    </details>
  );
}
