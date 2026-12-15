import './style.css';
import { NavLink } from 'react-router-dom';
import sample from '../../assets/main_nav/igu_2.svg';
import rg from '../../assets/main_nav/cutting.svg';
import temp from '../../assets/main_nav/temp.svg';
import dgu from '../../assets/main_nav/igu.svg';
import setting from '../../assets/main_nav/setting.svg';
// import igu from '../../assets/main_nav/igu_2.svg';

function Mainnav() {
    return (
        <nav className="mainnav">
            <NavLink to="/sample/set" aria-label="Sample" title="Sample"><img src={sample} alt="Sample" /></NavLink>
            <NavLink to="/rg/set"><img src={rg} alt="water_logo" /></NavLink>
            <NavLink to="/temp/set"><img src={temp} alt="water_logo" /></NavLink>
            <NavLink to="/dgu/set"><img src={dgu} alt="water_logo" /></NavLink>
            <NavLink to="/settings"><img src={setting} alt="Settings" /></NavLink>
        </nav>
    );
}

export default Mainnav;
