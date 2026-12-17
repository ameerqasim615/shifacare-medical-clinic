import { Routes, Route, Link } from 'react-router-dom';
import { Layout } from './components/layout';
import { Home, Departments, DepartmentDetail, Doctors, DoctorDetail, Contact } from './pages/Public';
import { Login, Register } from './pages/Auth';
import { Book } from './pages/Book';
import { Dashboard } from './pages/Dashboard';
import { Admin } from './pages/Admin';
import { Empty } from './components/ui';
export default function App(){
  return <Routes><Route element={<Layout/>}>
    <Route index element={<Home/>}/>
    <Route path="departments" element={<Departments/>}/>
    <Route path="departments/:slug" element={<DepartmentDetail/>}/>
    <Route path="doctors" element={<Doctors/>}/>
    <Route path="doctors/:slug" element={<DoctorDetail/>}/>
    <Route path="book" element={<Book/>}/>
    <Route path="contact" element={<Contact/>}/>
    <Route path="login" element={<Login/>}/>
    <Route path="register" element={<Register/>}/>
    <Route path="dashboard" element={<Dashboard/>}/>
    <Route path="admin" element={<Admin/>}/>
    <Route path="*" element={<section className="mx-auto max-w-3xl px-4 py-16">
      <Empty title="Page not found" text="The page you are looking for does not exist."
        action={<Link to="/" className="btn-primary">Back to home</Link>}/></section>}/>
  </Route></Routes>;
}
