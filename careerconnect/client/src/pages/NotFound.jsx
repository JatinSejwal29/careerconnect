import { Link } from 'react-router-dom';
import { Empty } from '../components/common';

export default () => <div className="container section"><Empty title="Page not found" text="The page you are looking for does not exist." action={<Link className="btn btn-primary" to="/">Back to home</Link>} /></div>;
