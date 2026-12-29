import { LOOKS } from "../../ui/Button";
import { Link } from "../../ui/route";

export const ForParents = () => (
  <Link to="/parent" className={`${LOOKS.child} grid place-items-center`}>
    For parents
  </Link>
);
