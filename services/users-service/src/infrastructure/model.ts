import mongoose from 'mongoose';
const address=new mongoose.Schema({label:{type:String,required:true},city:{type:String,required:true},address:{type:String,required:true}},{_id:false});
export const UserModel=mongoose.model('User',new mongoose.Schema({email:{type:String,unique:true,required:true,index:true},passwordHash:{type:String,required:true},name:{type:String,required:true},role:{type:String,enum:['cliente','administrador'],default:'cliente'},addresses:[address]},{timestamps:true}));
